import { ErrorApi, crearCliente, type Notificacion } from '@mantenimiento/shared';
import { BrowserWindow, Menu, Notification, app, dialog, ipcMain, net, protocol, safeStorage, session, shell, type IpcMainInvokeEvent } from 'electron';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Metodo, Resultado } from '../tipos';
import { detectar } from './deteccion';

const PRODUCCION = 'https://aca-mantenimiento.raizclara.com';
const ORIGEN = 'app://mantenimiento';
/** Otra dirección solo para desarrollo o pruebas, y nunca sin cifrar fuera de este equipo. */
function urlApi() {
  const u = process.env.MANTENIMIENTO_API;
  return u && (/^https:\/\//.test(u) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(u)) ? u.replace(/\/$/, '') : PRODUCCION;
}
if (process.env.MANTENIMIENTO_DATOS) app.setPath('userData', process.env.MANTENIMIENTO_DATOS);

let ventana: BrowserWindow | null = null;
let conSesion = false;

/** El token se cifra con la cuenta de Windows (DPAPI) y nunca llega a la ventana. */
const archivoToken = () => join(app.getPath('userData'), 'sesion.bin');
const almacen = {
  leer: async () => { try { return safeStorage.decryptString(await readFile(archivoToken())); } catch { return null; } },
  async guardar(t: string | null) {
    if (!t) return rm(archivoToken(), { force: true });
    if (!safeStorage.isEncryptionAvailable()) return; // sin cifrado no se guarda: habrá que entrar cada vez
    await writeFile(`${archivoToken()}.nuevo`, safeStorage.encryptString(t));
    await rename(`${archivoToken()}.nuevo`, archivoToken());
  },
};
const api = crearCliente({ base: urlApi(), tipo: 'escritorio', almacen, alExpirar: () => { conSesion = false; ventana?.webContents.send('sesion-expirada'); }, buscar: ((u: string, o: RequestInit) => net.fetch(u, o)) as typeof fetch });

function atender<A extends unknown[], T>(canal: string, f: (...a: A) => Promise<T>) {
  ipcMain.handle(canal, async (e: IpcMainInvokeEvent, ...a): Promise<Resultado<T>> => {
    if (!e.senderFrame?.url.startsWith(`${ORIGEN}/`)) throw new Error('Origen no permitido');
    try { return { ok: true, valor: await f(...(a as A)) }; } catch (x) {
      const err = x instanceof ErrorApi ? x : new ErrorApi(-1, 'LOCAL', x instanceof Error ? x.message : 'Error inesperado');
      return { ok: false, error: { estado: err.estado, codigo: err.codigo, mensaje: err.message, campos: err.campos } };
    }
  });
}
const rutaApi = (r: unknown) => { if (typeof r !== 'string' || !r.startsWith('/api/') || r.includes('..')) throw new Error('Ruta no permitida'); return r; };
const METODOS: Metodo[] = ['GET', 'POST', 'PUT', 'DELETE'];

atender('restaurar', async () => { const u = await api.restaurar(); conSesion = !!u; return u; });
atender('entrar', async (correo: string, clave: string) => { const u = await api.entrar(String(correo), String(clave)); conSesion = true; vistas = null; return u; });
atender('salir', async () => { conSesion = false; await api.salir(); });
atender('pedir', async (metodo: Metodo, ruta: string, cuerpo?: unknown) => { if (!METODOS.includes(metodo)) throw new Error('Método no permitido'); return api.pedir(metodo, rutaApi(ruta), cuerpo); });
atender('archivo', async (ruta: string) => { const b = await api.archivo(rutaApi(ruta)); return { datos: await b.arrayBuffer(), tipo: b.type }; });
atender('subir', async (ruta: string, foto: { datos: ArrayBuffer; nombre: string }) => { const f = new FormData(); f.append('archivo', new Blob([foto.datos], { type: 'image/jpeg' }), String(foto.nombre)); return api.crear(rutaApi(ruta), f); });
atender('guardar', async (ruta: string, nombre: string) => {
  const contenido = Buffer.from(await (await api.archivo(rutaApi(ruta))).arrayBuffer());
  const r = await dialog.showSaveDialog(ventana!, { defaultPath: join(app.getPath('downloads'), String(nombre).replace(/[^\w.-]/g, '_')) });
  if (r.canceled || !r.filePath) return false;
  await writeFile(r.filePath, contenido);
  shell.showItemInFolder(r.filePath);
  return true;
});
atender('detectar', detectar);

/** Avisos de Windows para lo que llegue mientras la aplicación está abierta. */
let vistas: number | null = null;
async function revisarAvisos() {
  if (!conSesion || !Notification.isSupported()) return;
  try {
    const { datos } = await api.obtener<{ datos: Notificacion[] }>('/api/notificaciones');
    const nuevas = vistas === null ? [] : datos.filter((n) => n.id > vistas! && !n.leidaEn);
    vistas = Math.max(vistas ?? 0, ...datos.map((n) => n.id));
    for (const n of nuevas.slice(0, 3)) {
      const aviso = new Notification({ title: n.titulo, body: n.mensaje });
      aviso.on('click', () => { mostrar(); ventana?.webContents.send('navegar', n.ordenId ? `/ordenes/${n.ordenId}` : '/ordenes'); });
      aviso.show();
    }
  } catch { /* sin conexión: se revisará en el próximo intento */ }
}

function mostrar() { if (!ventana) return crearVentana(); if (ventana.isMinimized()) ventana.restore(); ventana.focus(); }
function crearVentana() {
  const segura = { contextIsolation: true, nodeIntegration: false, sandbox: true };
  ventana = new BrowserWindow({
    width: 1240, height: 820, minWidth: 860, minHeight: 600, show: false, backgroundColor: '#f4f6f8', title: 'Mantenimiento', icon: join(__dirname, 'ventana', 'icono.png'),
    webPreferences: { ...segura, preload: join(__dirname, 'puente.cjs') },
  });
  ventana.once('ready-to-show', () => ventana?.show());
  ventana.on('closed', () => { ventana = null; });
  // La ventana no puede salir de la aplicación; las fotos ampliadas abren en una ventana aparte sin permisos.
  ventana.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(`${ORIGEN}/`)) e.preventDefault(); });
  ventana.webContents.setWindowOpenHandler(({ url }) => (url.startsWith(`blob:${ORIGEN}/`) ? { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: { ...segura, preload: undefined } } } : { action: 'deny' }));
  void ventana.loadURL(`${ORIGEN}/index.html`);
}
const ir = (ruta: string) => () => ventana?.webContents.send('navegar', ruta);

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', mostrar);
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    app.setAppUserModelId('com.raizclara.mantenimiento.escritorio');
    const raiz = join(__dirname, 'ventana');
    protocol.handle('app', (q) => {
      const f = normalize(join(raiz, decodeURIComponent(new URL(q.url).pathname)));
      return f.startsWith(raiz + sep) ? net.fetch(pathToFileURL(f).toString()) : new Response(null, { status: 404 });
    });
    session.defaultSession.setPermissionRequestHandler((_w, _p, permitir) => permitir(false));
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: 'Ir a', submenu: [{ label: 'Este computador', accelerator: 'Ctrl+1', click: ir('/') }, { label: 'Equipos', accelerator: 'Ctrl+2', click: ir('/equipos') }, { label: 'Órdenes', accelerator: 'Ctrl+3', click: ir('/ordenes') }, { label: 'Solicitudes', accelerator: 'Ctrl+4', click: ir('/solicitudes') }, { type: 'separator' }, { label: 'Salir', role: 'quit' }] },
      { label: 'Edición', submenu: [{ label: 'Cortar', role: 'cut' }, { label: 'Copiar', role: 'copy' }, { label: 'Pegar', role: 'paste' }, { label: 'Seleccionar todo', role: 'selectAll' }] },
      { label: 'Ver', submenu: [{ label: 'Actualizar', role: 'reload' }, { label: 'Acercar', role: 'zoomIn' }, { label: 'Alejar', role: 'zoomOut' }, { label: 'Tamaño normal', role: 'resetZoom' }, { label: 'Pantalla completa', role: 'togglefullscreen' }] },
      { label: 'Ayuda', submenu: [{ label: 'Acerca de', click: () => void dialog.showMessageBox({ type: 'info', title: 'Mantenimiento', message: `Mantenimiento ${app.getVersion()}`, detail: `Servidor: ${urlApi()}` }) }] },
    ]));
    crearVentana();
    setInterval(() => void revisarAvisos(), 60_000);
    setTimeout(() => void revisarAvisos(), 10_000);
  });
}
