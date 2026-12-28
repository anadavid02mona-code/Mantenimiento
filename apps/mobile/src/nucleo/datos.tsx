import { ErrorApi, consulta, crearCliente, type OrdenDetalle, type Pagina, type Repuesto, type UsuarioActual } from '@mantenimiento/shared';
import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { fetch as fetchExpo } from 'expo/fetch';
import { addNetworkStateListener } from 'expo-network';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import * as almacen from './almacen';
import { conPendientes, peticion, type Nueva, type Operacion, type OrdenLocal } from './cola';
import { enviarCola } from './sincronizar';

/** Sale de app.config.ts: la API de producción, o la que indique EXPO_PUBLIC_API_URL al desarrollar. */
export const URL_API = String(Constants.expoConfig?.extra?.urlApi ?? '');
let expirada = () => {};
export const api = crearCliente({ base: URL_API, tipo: 'movil', almacen: almacen.almacenToken, alExpirar: () => expirada(), buscar: fetchExpo as unknown as typeof fetch });

interface Datos {
  cargando: boolean; usuario: UsuarioActual | null; ordenes: OrdenLocal[]; repuestos: Repuesto[]; cola: Operacion[];
  enLinea: boolean; sincronizando: boolean; ultima: string | null; aviso: string;
  entrar(correo: string, clave: string): Promise<void>; salir(): Promise<void>; sincronizar(): Promise<void>;
  encolar(op: Nueva): void; descartar(op: Operacion): void; reintentar(op: Operacion): void;
}
const Ctx = createContext<Datos>(null!);
export const useDatos = () => useContext(Ctx);

export function ProveedorDatos({ children }: { children: ReactNode }) {
  const [cargando, setCargando] = useState(true);
  const [usuario, setUsuario] = useState<UsuarioActual | null>(null);
  const [base, setBase] = useState<OrdenDetalle[]>([]);
  const [repuestos, setRepuestos] = useState<Repuesto[]>([]);
  const [cola, setCola] = useState<Operacion[]>([]);
  const [enLinea, setEnLinea] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);
  const [ultima, setUltima] = useState<string | null>(null);
  const [aviso, setAviso] = useState('');
  const actual = useRef<UsuarioActual | null>(null);
  const enCurso = useRef<Promise<void> | null>(null);

  const abrir = useCallback((u: UsuarioActual | null) => {
    actual.current = u;
    setUsuario(u);
    setAviso('');
    setBase(u ? (almacen.leer<OrdenDetalle[]>(`ordenes:${u.id}`) ?? []) : []);
    setRepuestos(u ? (almacen.leer<Repuesto[]>('repuestos') ?? []) : []);
    setUltima(u ? almacen.leer<string>(`ultima:${u.id}`) : null);
    setCola(u ? almacen.leerCola(u.id) : []);
  }, []);

  const sincronizar = useCallback((): Promise<void> => {
    const u = actual.current;
    if (!u) return Promise.resolve();
    enCurso.current ??= (async () => {
      setSincronizando(true);
      const releer = () => { if (actual.current?.id === u.id) setCola(almacen.leerCola(u.id)); };
      try {
        const fin = await enviarCola({
          leerCola: () => (actual.current?.id === u.id ? almacen.leerCola(u.id) : []),
          enviar: async (op) => {
            const { metodo, ruta, cuerpo } = peticion(op);
            await api.pedir(metodo, ruta, op.tipo === 'evidencia' ? await almacen.formularioFoto(op.datos.uri) : cuerpo, { 'Idempotency-Key': op.id });
          },
          quitar: (op) => { almacen.quitarDeCola(op.id); if (op.tipo === 'evidencia') almacen.borrarFoto(op.datos.uri); },
          marcarError: (id, error) => { const op = almacen.leerCola(u.id).find((o) => o.id === id); if (op) almacen.cambiarEnCola({ ...op, error }); },
        });
        const [nuevas, reps] = await Promise.all([api.obtener<OrdenDetalle[]>('/api/ordenes/para-trabajar'), api.obtener<Pagina<Repuesto>>(`/api/repuestos${consulta({ activos: true, porPagina: 100 })}`)]);
        if (actual.current?.id !== u.id) return;
        const ahora = new Date().toISOString();
        almacen.guardar(`ordenes:${u.id}`, nuevas);
        almacen.guardar('repuestos', reps.datos);
        almacen.guardar(`ultima:${u.id}`, ahora);
        // Órdenes y cola cambian juntas en pantalla: nada parpadea ni aparece dos veces
        setBase(nuevas); setRepuestos(reps.datos); setUltima(ahora); releer();
        setEnLinea(true);
        setAviso(fin === 'pausada' ? 'Algunos cambios se enviarán en el próximo intento.' : '');
      } catch (e) {
        releer();
        if (e instanceof ErrorApi && e.sinConexion) setEnLinea(false);
        else if (!(e instanceof ErrorApi && e.estado === 401)) setAviso(e instanceof Error ? e.message : 'No se pudo sincronizar');
      } finally {
        setSincronizando(false);
        enCurso.current = null;
      }
    })();
    return enCurso.current;
  }, []);

  useEffect(() => {
    expirada = () => { almacen.guardar('usuario', null); abrir(null); };
    void (async () => {
      const guardado = almacen.leer<UsuarioActual>('usuario');
      try {
        const u = await api.restaurar();
        almacen.guardar('usuario', u);
        abrir(u);
      } catch { // sin conexión: se trabaja con lo guardado y la sesión se comprobará al volver
        setEnLinea(false);
        abrir(guardado);
      }
      setCargando(false);
      void sincronizar();
    })();
    const red = addNetworkStateListener((r) => { if (r.isConnected === false) setEnLinea(false); else void sincronizar(); });
    const estado = AppState.addEventListener('change', (s) => { if (s === 'active') void sincronizar(); });
    const reloj = setInterval(() => void sincronizar(), 60_000);
    return () => { red.remove(); estado.remove(); clearInterval(reloj); };
  }, [abrir, sincronizar]);

  const valor = useMemo<Datos>(() => {
    const uid = () => actual.current!.id;
    const releer = () => setCola(almacen.leerCola(uid()));
    return {
      cargando, usuario, repuestos, cola, enLinea, sincronizando, ultima, aviso, sincronizar,
      ordenes: base.map((o) => conPendientes(o, cola)),
      async entrar(correo, clave) {
        const u = await api.entrar(correo, clave);
        if (u.rol !== 'TECNICO') { await api.salir(); throw new Error('Esta aplicación es para técnicos. Use la web para entrar con su cuenta.'); }
        almacen.guardar('usuario', u);
        abrir(u);
        void sincronizar();
      },
      async salir() { almacen.guardar('usuario', null); abrir(null); await api.salir(); },
      encolar(op) { almacen.agregarACola(uid(), { ...op, id: randomUUID(), creadaEn: new Date().toISOString() } as Operacion); releer(); void sincronizar(); },
      descartar(op) { almacen.quitarDeCola(op.id); if (op.tipo === 'evidencia') almacen.borrarFoto(op.datos.uri); releer(); void sincronizar(); },
      reintentar(op) { almacen.cambiarEnCola({ ...op, error: undefined }); releer(); void sincronizar(); },
    };
  }, [cargando, usuario, base, repuestos, cola, enLinea, sincronizando, ultima, aviso, sincronizar, abrir]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
