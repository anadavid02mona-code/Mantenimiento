// Recorrido completo con navegador real: web (usuario y administrador) + móvil (técnico, con y sin conexión).
// Requiere la API y la web en marcha y el móvil exportado: npm run e2e:movil
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { WEB, entrar, paso, servir, verificar } from './apoyo.mjs';

const CAPTURAS = process.env.CAPTURAS ?? 'e2e/capturas';
mkdirSync(CAPTURAS, { recursive: true });
const servidor = await servir(process.env.MOVIL_WEB ?? 'apps/mobile/dist', 8081);
const nav = await chromium.launch({ channel: process.env.NAVEGADOR ?? 'msedge' });
const titulo = `Prueba integral ${Date.now().toString(36)}`;
const errores = [];
const sesion = async (opciones) => { const c = await nav.newContext({ locale: 'es-CO', ...opciones }); const p = await c.newPage(); p.setDefaultTimeout(12_000); p.on('pageerror', (e) => errores.push(e.message)); return p; };
let actual;
try {
  paso('Web: el usuario reporta una falla');
  const u = actual = await sesion();
  await u.goto(`${WEB}/solicitudes?nueva=1`);
  await entrar(u, 'USUARIO');
  await u.getByRole('combobox', { name: /Equipo/ }).fill('EQ-004');
  await u.getByRole('option', { name: /EQ-004/ }).click();
  await u.getByLabel(/Qué falla/).fill(titulo);
  await u.getByLabel(/Descripción/).fill('El equipo se apaga al abrir varias aplicaciones.');
  await u.getByRole('button', { name: 'Enviar reporte' }).click();
  await u.getByText(titulo).waitFor();
  verificar(await u.getByRole('link', { name: 'Usuarios' }).count() === 0, 'el usuario no ve opciones de administración');

  paso('Web: el administrador la convierte en orden y asigna al técnico');
  const a = actual = await sesion();
  await a.goto(`${WEB}/solicitudes?estado=PENDIENTE`);
  await entrar(a, 'ADMINISTRADOR');
  await a.getByRole('row', { name: new RegExp(titulo) }).getByRole('button', { name: 'Crear orden' }).click();
  await a.getByLabel('Prioridad').selectOption('ALTA');
  await a.getByRole('dialog').getByLabel('Técnico').selectOption({ label: 'Carlos Técnico' });
  await a.getByRole('dialog').getByRole('button', { name: 'Crear orden' }).click();
  await a.waitForURL(/ordenes\/\d+/);
  const id = a.url().split('/').pop();

  paso('Móvil: el técnico entra y ve la orden asignada');
  const m = actual = await sesion({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await m.goto('http://localhost:8081');
  await entrar(m, 'TECNICO');
  await m.getByText(titulo).waitFor();
  await m.screenshot({ path: `${CAPTURAS}/movil-lista.png` });

  paso('Móvil: SIN CONEXIÓN atiende la orden');
  await m.context().setOffline(true);
  await m.getByText(titulo).click();
  await m.getByRole('button', { name: 'Iniciar trabajo' }).click();
  await m.getByLabel('Qué se encontró').fill('Memoria insuficiente');
  await m.getByLabel('Costo de mano de obra (COP)').fill('35000');
  await m.getByRole('button', { name: 'Guardar diagnóstico' }).click();
  await m.getByLabel('Nueva actividad').fill('Cambio de memoria');
  await m.getByRole('button', { name: 'Agregar actividad' }).click();
  await m.getByRole('button', { name: 'Usar repuesto' }).click();
  await m.getByRole('button', { name: /Memoria RAM/ }).click();
  await m.getByRole('button', { name: 'Usar en la orden' }).click();
  const [selector] = await Promise.all([m.waitForEvent('filechooser'), m.getByRole('button', { name: 'Galería' }).click()]);
  await selector.setFiles('apps/mobile/assets/icono.png');
  await m.getByText(/sin enviar: 1\./).waitFor();
  await m.getByRole('button', { name: 'Pedir firma' }).click();
  await m.waitForTimeout(600); // termina la animación de la hoja
  const r = await m.getByLabel('Recuadro para firmar').boundingBox();
  await m.mouse.move(r.x + 40, r.y + 120); await m.mouse.down();
  for (let i = 1; i <= 12; i++) await m.mouse.move(r.x + 40 + i * 18, r.y + 100 + 40 * Math.sin(i));
  await m.mouse.up();
  await m.screenshot({ path: `${CAPTURAS}/movil-firma.png` });
  await m.getByRole('button', { name: 'Guardar firma' }).click();
  await m.getByText('Firmó Marta Usuaria').waitFor();
  await m.getByRole('button', { name: 'Finalizar orden' }).click();
  await m.getByRole('button', { name: 'Confirmar' }).click();
  await m.getByText('Cambios guardados en el teléfono, sin enviar: 7').waitFor();
  await m.screenshot({ path: `${CAPTURAS}/movil-sin-conexion.png` });

  paso('Móvil: los cambios quedan guardados en el dispositivo y aún no llegan a la web');
  verificar(await m.evaluate(() => JSON.parse(localStorage['movil:cola']).length) === 7, 'los 7 cambios están guardados en el dispositivo');
  await a.goto(`${WEB}/ordenes/${id}`);
  await a.getByText('Asignada').first().waitFor();
  verificar(true, 'la web todavía muestra la orden asignada');

  paso('Móvil: vuelve la conexión y se sincroniza');
  await m.context().setOffline(false);
  await m.getByText('Esta orden ya no está entre sus pendientes.').waitFor({ timeout: 20_000 }).catch(async () => { await m.goto('http://localhost:8081'); await m.getByRole('button', { name: /sincronizar/i }).first().click(); });
  await m.waitForFunction(() => JSON.parse(localStorage['movil:cola']).length === 0, null, { timeout: 15_000 });
  verificar(true, 'la cola quedó vacía');

  paso('Web: el administrador revisa y cierra');
  await a.reload();
  await a.getByText('Memoria insuficiente').waitFor();
  for (const t of ['Cambio de memoria', 'Memoria RAM 8 GB DDR4', 'Marta Usuaria']) verificar(await a.getByText(t).count() > 0, `aparece «${t}»`);
  await a.getByRole('img', { name: /Foto 1/ }).waitFor();
  await a.getByRole('img', { name: /Firma de/ }).waitFor();
  verificar(true, 'aparecen la foto y la firma');
  await a.getByRole('button', { name: 'Cerrar orden' }).click();
  await a.getByRole('button', { name: 'Confirmar' }).click();
  await a.getByText('Cerrada').first().waitFor();
  await a.screenshot({ path: `${CAPTURAS}/web-orden.png`, fullPage: true });
  const [bajada] = await Promise.all([a.waitForEvent('download'), a.getByRole('button', { name: 'Informe PDF' }).click()]);
  await bajada.saveAs(`${CAPTURAS}/informe.pdf`);

  paso('Web: el usuario ve su reporte resuelto');
  await u.reload();
  await u.getByRole('row', { name: new RegExp(titulo) }).getByText('Cerrada').waitFor();
  verificar(errores.length === 0, `sin errores de JavaScript${errores.length ? `: ${errores.join(' | ')}` : ''}`);
  console.log(`\nRecorrido completo correcto (orden ${id}).`);
} catch (e) {
  await actual?.screenshot({ path: `${CAPTURAS}/fallo.png` });
  console.error(e.message, errores);
  process.exitCode = 1;
} finally {
  await nav.close();
  servidor.close();
}
