import type { Operacion } from './cola';

/** Equivalente para el navegador, solo para desarrollar y probar las pantallas. La aplicación entregada es la de Android. */
const P = 'movil:';
type Fila = { usuarioId: number; op: Operacion };
const filas = (): Fila[] => JSON.parse(localStorage.getItem(`${P}cola`) ?? '[]');
const escribir = (f: Fila[]) => localStorage.setItem(`${P}cola`, JSON.stringify(f));

export const almacenToken = {
  leer: async () => sessionStorage.getItem(`${P}token`),
  guardar: async (t: string | null) => { if (t) sessionStorage.setItem(`${P}token`, t); else sessionStorage.removeItem(`${P}token`); },
};
export const leer = <T>(clave: string): T | null => JSON.parse(localStorage.getItem(P + clave) ?? 'null');
export const guardar = (clave: string, valor: unknown) => localStorage.setItem(P + clave, JSON.stringify(valor));
export const leerCola = (usuarioId: number) => filas().filter((f) => f.usuarioId === usuarioId).map((f) => f.op);
export const agregarACola = (usuarioId: number, op: Operacion) => escribir([...filas(), { usuarioId, op }]);
export const cambiarEnCola = (op: Operacion) => escribir(filas().map((f) => (f.op.id === op.id ? { ...f, op } : f)));
export const quitarDeCola = (id: string) => escribir(filas().filter((f) => f.op.id !== id));
export const conservarFoto = async (uri: string) => uri;
export async function formularioFoto(uri: string) {
  const f = new FormData();
  f.append('archivo', await (await fetch(uri)).blob(), 'foto.jpg');
  return f;
}
export const borrarFoto = (_uri: string) => undefined;
