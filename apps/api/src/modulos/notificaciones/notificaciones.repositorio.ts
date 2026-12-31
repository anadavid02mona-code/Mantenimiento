import { GESTION } from '@mantenimiento/shared';
import { prisma, type Db } from '../../nucleo/prisma';

export interface Aviso { clave: string; tipo: 'ASIGNACION' | 'ESTADO' | 'VENCIMIENTO' | 'STOCK' | 'SOLICITUD'; titulo: string; mensaje: string; ordenId?: number }

/** La clave es única por usuario: un mismo aviso nunca se repite. */
export const crear = (usuarios: (number | null | undefined)[], aviso: Aviso, db: Db = prisma) =>
  db.notificacion.createMany({
    data: [...new Set(usuarios.filter((u): u is number => Boolean(u)))].map((usuarioId) => ({ ...aviso, usuarioId })), skipDuplicates: true,
  });
export const gestores = async (db: Db = prisma) =>
  (await db.usuario.findMany({ where: { rol: { in: GESTION }, activo: true }, select: { id: true } })).map((u) => u.id);

export const listar = async (usuarioId: number) => {
  const [datos, sinLeer] = await prisma.$transaction([
    prisma.notificacion.findMany({ where: { usuarioId }, orderBy: { id: 'desc' }, take: 50, omit: { clave: true, usuarioId: true } }),
    prisma.notificacion.count({ where: { usuarioId, leidaEn: null } }),
  ]);
  return { datos, sinLeer };
};
export const marcarLeidas = (usuarioId: number, id?: number) =>
  prisma.notificacion.updateMany({ where: { usuarioId, leidaEn: null, ...(id && { id }) }, data: { leidaEn: new Date() } });
