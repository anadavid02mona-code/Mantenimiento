import { ErrorApi, crearCliente } from '@mantenimiento/shared';
import { QueryClient } from '@tanstack/react-query';

export const api = crearCliente({ base: '', tipo: 'web', alExpirar: () => window.dispatchEvent(new Event('sesion-expirada')) });

export const consultas = new QueryClient({
  defaultOptions: { queries: { staleTime: 10_000, retry: (n, e) => n < 2 && e instanceof ErrorApi && (e.sinConexion || e.estado >= 500) } },
});
/** Tras un cambio se vuelve a pedir todo lo que está en pantalla: así tablero, listas y detalle nunca se contradicen. */
export const refrescar = () => consultas.invalidateQueries();

export async function descargar(ruta: string, nombre: string) {
  const url = URL.createObjectURL(await api.archivo(ruta));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : 'Ocurrió un error inesperado');
