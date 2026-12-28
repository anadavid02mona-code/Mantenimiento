import type { EstadoSolicitud } from '@mantenimiento/shared';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { contiene, prisma, saltar, type Db, type Prisma } from '../../nucleo/prisma';

const include = {
  equipo: { select: { id: true, codigo: true, marca: true, modelo: true } }, reportadaPor: { select: { nombre: true } }, orden: { select: { id: true, estado: true } },
} satisfies Prisma.SolicitudInclude;
const visiblePara = (u: UsuarioSesion): Prisma.SolicitudWhereInput => (u.rol === 'ADMINISTRADOR' ? {} : { reportadaPorId: u.id });

export async function listar(u: UsuarioSesion, f: { pagina: number; porPagina: number; buscar?: string; estado?: EstadoSolicitud }) {
  const where: Prisma.SolicitudWhereInput = { ...visiblePara(u), ...(f.estado && { estado: f.estado }), ...(f.buscar && { OR: [{ titulo: contiene(f.buscar) }, { equipo: { codigo: contiene(f.buscar) } }] }) };
  const [datos, total] = await prisma.$transaction([
    prisma.solicitud.findMany({ where, include, orderBy: { id: 'desc' }, ...saltar(f) }), prisma.solicitud.count({ where }),
  ]);
  return { datos, total, pagina: f.pagina, porPagina: f.porPagina };
}
export const crear = (data: Prisma.SolicitudUncheckedCreateInput, db: Db) => db.solicitud.create({ data, include });
/** Resuelve la solicitud solo si sigue pendiente; devuelve null si otro administrador ya la atendió. */
export async function resolver(id: number, data: { estado: 'CONVERTIDA' | 'RECHAZADA'; motivoRechazo?: string }, db: Db) {
  const { count } = await db.solicitud.updateMany({ where: { id, estado: 'PENDIENTE' }, data });
  return count ? db.solicitud.findUniqueOrThrow({ where: { id }, include }) : null;
}
