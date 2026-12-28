import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { openDatabaseSync } from 'expo-sqlite';
import type { Operacion } from './cola';

/** Datos en el teléfono: SQLite para órdenes y cambios sin enviar; el token va aparte, en el almacén cifrado de Android. */
const db = openDatabaseSync('mantenimiento.db');
db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS dato (clave TEXT PRIMARY KEY, valor TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS cola (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, usuario_id INTEGER NOT NULL, operacion TEXT NOT NULL);
`);

const TOKEN = 'renovacion';
export const almacenToken = {
  leer: () => SecureStore.getItemAsync(TOKEN),
  guardar: (t: string | null) => (t ? SecureStore.setItemAsync(TOKEN, t) : SecureStore.deleteItemAsync(TOKEN)),
};
export function leer<T>(clave: string): T | null {
  const f = db.getFirstSync<{ valor: string }>('SELECT valor FROM dato WHERE clave = ?', [clave]);
  return f ? (JSON.parse(f.valor) as T) : null;
}
export function guardar(clave: string, valor: unknown) {
  if (valor === null) db.runSync('DELETE FROM dato WHERE clave = ?', [clave]);
  else db.runSync('INSERT INTO dato (clave, valor) VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor', [clave, JSON.stringify(valor)]);
}
export const leerCola = (usuarioId: number): Operacion[] =>
  db.getAllSync<{ operacion: string }>('SELECT operacion FROM cola WHERE usuario_id = ? ORDER BY n', [usuarioId]).map((f) => JSON.parse(f.operacion) as Operacion);
export const agregarACola = (usuarioId: number, op: Operacion) => { db.runSync('INSERT INTO cola (id, usuario_id, operacion) VALUES (?, ?, ?)', [op.id, usuarioId, JSON.stringify(op)]); };
export const cambiarEnCola = (op: Operacion) => { db.runSync('UPDATE cola SET operacion = ? WHERE id = ?', [JSON.stringify(op), op.id]); };
export const quitarDeCola = (id: string) => { db.runSync('DELETE FROM cola WHERE id = ?', [id]); };

/** La cámara guarda en una carpeta temporal: la foto se copia a la de la app para que siga ahí al sincronizar. */
export async function conservarFoto(uri: string, nombre: string) {
  const destino = new File(Paths.document, `${nombre}.jpg`);
  await new File(uri).copy(destino);
  return destino.uri;
}
export async function formularioFoto(uri: string) {
  const archivo = new File(uri);
  if (!archivo.exists) throw new Error('La foto ya no está en el teléfono');
  const f = new FormData();
  f.append('archivo', archivo as unknown as Blob);
  return f;
}
export function borrarFoto(uri: string) {
  const a = new File(uri);
  if (a.exists) a.delete();
}
