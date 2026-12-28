import { prisma, type Prisma } from '../../nucleo/prisma';

export const sedes = () => prisma.sede.findMany({ orderBy: { nombre: 'asc' }, include: { _count: { select: { areas: true } } } });
export const areas = () => prisma.area.findMany({ orderBy: [{ sede: { nombre: 'asc' } }, { nombre: 'asc' }], include: { sede: { select: { nombre: true } }, _count: { select: { equipos: true } } } });
export const tipos = () => prisma.tipoEquipo.findMany({ orderBy: { nombre: 'asc' }, include: { _count: { select: { equipos: true } } } });

export const crear = {
  sede: (data: Prisma.SedeCreateInput) => prisma.sede.create({ data }),
  area: (data: Prisma.AreaUncheckedCreateInput) => prisma.area.create({ data }),
  tipo: (data: Prisma.TipoEquipoCreateInput) => prisma.tipoEquipo.create({ data }),
};
export const actualizar = {
  sede: (id: number, data: Prisma.SedeUpdateInput) => prisma.sede.update({ where: { id }, data }),
  area: (id: number, data: Prisma.AreaUncheckedUpdateInput) => prisma.area.update({ where: { id }, data }),
  tipo: (id: number, data: Prisma.TipoEquipoUpdateInput) => prisma.tipoEquipo.update({ where: { id }, data }),
};
/** Si algo la usa, la base lo impide y la API responde 409. */
export const eliminar = {
  sede: (id: number) => prisma.sede.delete({ where: { id } }),
  area: (id: number) => prisma.area.delete({ where: { id } }),
  tipo: (id: number) => prisma.tipoEquipo.delete({ where: { id } }),
};
