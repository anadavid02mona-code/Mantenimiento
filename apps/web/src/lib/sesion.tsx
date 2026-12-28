import type { UsuarioActual } from '@mantenimiento/shared';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, consultas, mensajeDe } from './api';

interface Sesion { usuario: UsuarioActual; entrar(correo: string, clave: string): Promise<void>; salir(): Promise<void>; actualizar(u: UsuarioActual): void }
type Contexto = Omit<Sesion, 'usuario'> & { usuario: UsuarioActual | null; cargando: boolean; error: string; reintentar(): void };
const Ctx = createContext<Contexto | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioActual | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const reintentar = useCallback(() => {
    setCargando(true);
    setError('');
    api.restaurar().then(setUsuario, (e) => setError(mensajeDe(e))).finally(() => setCargando(false));
  }, []);
  useEffect(reintentar, [reintentar]);
  useEffect(() => {
    const cerrar = () => { consultas.clear(); setUsuario(null); };
    window.addEventListener('sesion-expirada', cerrar);
    return () => window.removeEventListener('sesion-expirada', cerrar);
  }, []);

  const entrar = async (correo: string, clave: string) => { const u = await api.entrar(correo, clave); consultas.clear(); setUsuario(u); };
  const salir = async () => { await api.salir(); consultas.clear(); setUsuario(null); };
  return <Ctx.Provider value={{ usuario, cargando, error, reintentar, entrar, salir, actualizar: setUsuario }}>{children}</Ctx.Provider>;
}
export const useAcceso = () => useContext(Ctx)!;
/** Dentro de las páginas privadas siempre hay usuario. */
export const useSesion = () => useContext(Ctx) as Sesion;
