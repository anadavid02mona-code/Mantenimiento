import type { EstadoEquipo } from '@mantenimiento/shared';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { contiene, prisma, saltar, type Db, type Prisma } from '../../nucleo/prisma';

export const include = {
  tipo: { select: { id: true, nombre: true } }, responsable: { select: { id: true, nombre: true } },
  area: { select: { id: true, nombre: true, sede: { select: { id: true, nombre: true } } } },
} satisfies Prisma.EquipoInclude;

/** El usuario solo ve los equipos a su cargo o de su área. */
export function visiblePara(u: UsuarioSesion): Prisma.EquipoWhereInput {
  if (u.rol !== 'USUARIO') return {};
  return { OR: [{ responsableId: u.id }, ...(u.areaId ? [{ areaId: u.areaId }] : [])] };
}

export interface Filtros { pagina: number; porPagina: number; buscar?: string; estado?: EstadoEquipo; tipoId?: number; sedeId?: number; areaId?: number }
export function condicion(u: UsuarioSesion, f: Omit<Filtros, 'pagina' | 'porPagina'>): Prisma.EquipoWhereInput {
  return { AND: [visiblePara(u), {
    ...(f.estado && { estado: f.estado }), ...(f.tipoId && { tipoId: f.tipoId }), ...(f.areaId && { areaId: f.areaId }), ...(f.sedeId && { area: { sedeId: f.sedeId } }),
  }, f.buscar ? { OR: [
    { codigo: contiene(f.buscar) }, { serial: contiene(f.buscar) }, { marca: contiene(f.buscar) }, { modelo: contiene(f.buscar) },
    { responsable: { nombre: contiene(f.buscar) } },
  ] } : {}] };
}
export async function listar(u: UsuarioSesion, f: Filtros) {
  const where = condicion(u, f);
  const [datos, total] = await prisma.$transaction([
    prisma.equipo.findMany({ where, include, orderBy: { codigo: 'asc' }, ...saltar(f) }), prisma.equipo.count({ where }),
  ]);
  return { datos, total, pagina: f.pagina, porPagina: f.porPagina };
}
export const buscarUno = (u: UsuarioSesion, donde: Prisma.EquipoWhereInput) => prisma.equipo.findFirst({
  where: { AND: [donde, visiblePara(u)] },
  include: { ...include, fotos: { select: { id: true, nombre: true }, orderBy: { creadoEn: 'asc' } } },
});
export const porSerial = (serial: string) => prisma.equipo.findFirst({ where: { serial: { equals: serial, mode: 'insensitive' } }, include });
export const crear = (data: Prisma.EquipoUncheckedCreateInput, db: Db = prisma) => db.equipo.create({ data, include });
export const actualizar = (id: number, data: Prisma.EquipoUncheckedUpdateInput, db: Db = prisma) => db.equipo.update({ where: { id }, data, include });
export const eliminar = (id: number) =>
  prisma.$transaction([prisma.archivo.deleteMany({ where: { equipoId: id } }), prisma.equipo.delete({ where: { id } })]);
export const contarFotos = (equipoId: number) => prisma.archivo.count({ where: { equipoId } });

export const intervenciones = (equipoId: number) => prisma.orden.findMany({
  where: { equipoId }, orderBy: { id: 'desc' },
  include: {
    tecnico: { select: { nombre: true } }, actividades: { select: { descripcion: true, minutos: true, creadoEn: true }, orderBy: { id: 'asc' } },
    movimientos: { select: { cantidad: true, costoUnitario: true, repuesto: { select: { id: true, nombre: true } } } },
  },
});
