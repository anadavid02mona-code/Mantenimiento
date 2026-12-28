import type { Rol } from '@mantenimiento/shared';
import { contiene, prisma, saltar, type Db, type Prisma } from '../../nucleo/prisma';

const select = {
  id: true, nombre: true, correo: true, rol: true, telefono: true, activo: true, areaId: true, creadoEn: true,
  area: { select: { nombre: true, sede: { select: { nombre: true } } } },
} satisfies Prisma.UsuarioSelect;

export async function listar(f: { pagina: number; porPagina: number; buscar?: string; rol?: Rol }) {
  const where: Prisma.UsuarioWhereInput = {
    ...(f.rol && { rol: f.rol }), ...(f.buscar && { OR: [{ nombre: contiene(f.buscar) }, { correo: contiene(f.buscar) }] }),
  };
  const [datos, total] = await prisma.$transaction([
    prisma.usuario.findMany({ where, select, orderBy: { nombre: 'asc' }, ...saltar(f) }), prisma.usuario.count({ where }),
  ]);
  return { datos, total, pagina: f.pagina, porPagina: f.porPagina };
}
/** Lista corta para los selectores (sin correos ni teléfonos). */
export const opciones = (rol?: Rol) =>
  prisma.usuario.findMany({ where: { activo: true, ...(rol && { rol }) }, select: { id: true, nombre: true, rol: true }, orderBy: { nombre: 'asc' } });
export const obtener = (id: number, db: Db = prisma) => db.usuario.findUnique({ where: { id }, select });
export const crear = (data: Prisma.UsuarioUncheckedCreateInput) => prisma.usuario.create({ data, select });
export const actualizar = (id: number, data: Prisma.UsuarioUncheckedUpdateInput, db: Db) => db.usuario.update({ where: { id }, data, select });
export const otrosAdministradores = (id: number, db: Db) => db.usuario.count({ where: { rol: 'ADMINISTRADOR', activo: true, id: { not: id } } });
export const ordenesAbiertas = (tecnicoId: number, db: Db) =>
  db.orden.count({ where: { tecnicoId, estado: { in: ['ASIGNADA', 'EN_PROCESO', 'EN_ESPERA_REPUESTO'] } } });
