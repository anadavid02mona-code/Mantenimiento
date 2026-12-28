import { prisma, type Db } from '../../nucleo/prisma';

export const usuarioPorCorreo = (correo: string) => prisma.usuario.findUnique({ where: { correo } });
export const usuarioPorId = (id: number) => prisma.usuario.findUniqueOrThrow({ where: { id }, include: { area: { include: { sede: true } } } });
export const actualizarUsuario = (id: number, data: Parameters<Db['usuario']['update']>[0]['data'], db: Db = prisma) =>
  db.usuario.update({ where: { id }, data });

export const crearSesion = (data: { usuarioId: number; tokenHash: string; cliente: string; expiraEn: Date }) => prisma.sesion.create({ data });
export const sesionPorToken = (hash: string) =>
  prisma.sesion.findFirst({ where: { OR: [{ tokenHash: hash }, { tokenAnterior: hash }] }, include: { usuario: true } });
/** Cambia el token solo si nadie lo cambió antes (evita que dos peticiones simultáneas lo roten a la vez). */
export const rotarSesion = async (id: string, actual: string, nuevo: string, expiraEn: Date) =>
  (await prisma.sesion.updateMany({
    where: { id, tokenHash: actual, revocadaEn: null }, data: { tokenHash: nuevo, tokenAnterior: actual, rotadoEn: new Date(), expiraEn },
  })).count === 1;
export const reemplazarToken = (id: string, nuevo: string) => prisma.sesion.update({ where: { id }, data: { tokenHash: nuevo } });
export const revocarSesion = (id: string) => prisma.sesion.updateMany({ where: { id, revocadaEn: null }, data: { revocadaEn: new Date() } });
export const revocarTodas = (usuarioId: number, excepto?: string, db: Db = prisma) =>
  db.sesion.updateMany({ where: { usuarioId, revocadaEn: null, ...(excepto && { id: { not: excepto } }) }, data: { revocadaEn: new Date() } });

export const crearRecuperacion = (usuarioId: number, tokenHash: string, expiraEn: Date) =>
  prisma.$transaction([
    prisma.recuperacionClave.updateMany({ where: { usuarioId, usadoEn: null }, data: { usadoEn: new Date() } }),
    prisma.recuperacionClave.create({ data: { usuarioId, tokenHash, expiraEn } }),
  ]);
/** Marca el token como usado y devuelve su dueño; null si no sirve. Atómico: solo funciona una vez. */
export async function consumirRecuperacion(tokenHash: string, db: Db) {
  const { count } = await db.recuperacionClave.updateMany({
    where: { tokenHash, usadoEn: null, expiraEn: { gt: new Date() } }, data: { usadoEn: new Date() },
  });
  return count ? (await db.recuperacionClave.findUniqueOrThrow({ where: { tokenHash } })).usuarioId : null;
}
