import type { UsuarioActual } from '@mantenimiento/shared';
import type { Deteccion } from './principal/deteccion';

export type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
export interface ErrorPlano { estado: number; codigo: string; mensaje: string; campos: Record<string, string> }
/** Los errores cruzan como datos, porque Electron no conserva las clases entre procesos. */
export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: ErrorPlano };
export interface Puente {
  restaurar(): Promise<Resultado<UsuarioActual | null>>;
  entrar(correo: string, clave: string): Promise<Resultado<UsuarioActual>>;
  salir(): Promise<Resultado<void>>;
  pedir(metodo: Metodo, ruta: string, cuerpo?: unknown): Promise<Resultado<unknown>>;
  archivo(ruta: string): Promise<Resultado<{ datos: ArrayBuffer; tipo: string }>>;
  subir(ruta: string, foto: { datos: ArrayBuffer; nombre: string }): Promise<Resultado<unknown>>;
  guardar(ruta: string, nombre: string): Promise<Resultado<boolean>>;
  detectar(): Promise<Resultado<Deteccion>>;
  alExpirar(f: () => void): void;
  alNavegar(f: (ruta: string) => void): void;
}
