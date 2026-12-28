import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CategoriaArchivo } from '@prisma/client';
import { config } from '../../config';
import { invalido } from '../../nucleo/errores';
import { prisma, type Db } from '../../nucleo/prisma';

export const TAMANO_MAX = 5 * 1024 * 1024;
export const recibirArchivo = multer({ storage: multer.memoryStorage(), limits: { fileSize: TAMANO_MAX, files: 1 } }).single('archivo');

/** Identifica la imagen por sus primeros bytes: la extensión y el tipo que declara el cliente se pueden falsificar. */
export function tipoReal(b: Buffer): string | null {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** El nombre en disco es el UUID del registro; el nombre original solo se guarda como dato. */
export const rutaEnDisco = (id: string) => join(config.carpetaArchivos, id);

export async function guardarImagen(
  archivo: { nombre: string; bytes: Buffer } | undefined, categoria: CategoriaArchivo, subidoPorId: number,
  destino: { equipoId?: number; ordenId?: number }, db: Db = prisma,
) {
  if (!archivo?.bytes.length) throw invalido('Adjunte una imagen');
  const mime = tipoReal(archivo.bytes);
  if (!mime) throw invalido('El archivo debe ser una imagen PNG, JPG o WEBP');
  const id = randomUUID();
  await mkdir(config.carpetaArchivos, { recursive: true });
  await writeFile(rutaEnDisco(id), archivo.bytes, { flag: 'wx' });
  try {
    return await db.archivo.create({
      data: { id, categoria, mime, nombre: archivo.nombre.slice(0, 200), tamano: archivo.bytes.length, subidoPorId, ...destino },
      select: { id: true, categoria: true, nombre: true, mime: true, creadoEn: true },
    });
  } catch (e) {
    await rm(rutaEnDisco(id), { force: true });
    throw e;
  }
}

export async function eliminarImagen(id: string, db: Db = prisma) {
  await db.archivo.delete({ where: { id } });
  await rm(rutaEnDisco(id), { force: true });
}
