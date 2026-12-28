import { ErrorApi } from '@mantenimiento/shared';
import { QueryClient } from '@tanstack/react-query';
import type { Metodo, Puente, Resultado } from '../tipos';

declare global { interface Window { escritorio: Puente } }

/**
 * Reemplaza a apps/web/src/lib/api.ts con las mismas funciones. La diferencia: aquí la ventana
 * no se conecta a internet; se lo pide al proceso principal, que guarda la sesión.
 */
const p = window.escritorio;
async function abrir<T>(r: Promise<Resultado<T>>): Promise<T> {
  const x = await r;
  if (x.ok) return x.valor;
  throw new ErrorApi(x.error.estado, x.error.codigo, x.error.mensaje, x.error.campos);
}
const pedir = <T>(metodo: Metodo, ruta: string, cuerpo?: unknown) => abrir(p.pedir(metodo, ruta, cuerpo)) as Promise<T>;
p.alExpirar(() => window.dispatchEvent(new Event('sesion-expirada')));

export const api = {
  pedir, restaurar: () => abrir(p.restaurar()), entrar: (correo: string, clave: string) => abrir(p.entrar(correo, clave)), salir: () => abrir(p.salir()),
  obtener: <T>(ruta: string) => pedir<T>('GET', ruta),
  async crear<T>(ruta: string, cuerpo: unknown = {}): Promise<T> {
    if (!(cuerpo instanceof FormData)) return pedir<T>('POST', ruta, cuerpo);
    const f = cuerpo.get('archivo') as File;
    return abrir(p.subir(ruta, { datos: await f.arrayBuffer(), nombre: f.name })) as Promise<T>;
  },
  actualizar: <T>(ruta: string, cuerpo: unknown) => pedir<T>('PUT', ruta, cuerpo), eliminar: <T = void>(ruta: string) => pedir<T>('DELETE', ruta),
  archivo: async (ruta: string) => { const { datos, tipo } = await abrir(p.archivo(ruta)); return new Blob([datos], { type: tipo }); },
  detectar: () => abrir(p.detectar()),
};
export const consultas = new QueryClient({ defaultOptions: { queries: { staleTime: 10_000, retry: (n, e) => n < 2 && e instanceof ErrorApi && (e.sinConexion || e.estado >= 500) } } });
export const refrescar = () => consultas.invalidateQueries();
export const descargar = async (ruta: string, nombre: string) => { await abrir(p.guardar(ruta, nombre)); };
export const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : 'Ocurrió un error inesperado');
