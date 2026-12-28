import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { contiene, prisma, Prisma, saltar, type Db } from '../../nucleo/prisma';

const include = {
  equipo: { select: { id: true, codigo: true, marca: true, modelo: true, estado: true, area: { select: { nombre: true, sede: { select: { nombre: true } } } } } },
  tecnico: { select: { id: true, nombre: true } }, plantilla: { select: { id: true, nombre: true } },
} satisfies Prisma.ProgramacionInclude;

export async function listar(u: UsuarioSesion, f: { pagina: number; porPagina: number; buscar?: string; desde?: string; hasta?: string; activas?: boolean }) {
  const where: Prisma.ProgramacionWhereInput = {
    ...(u.rol === 'TECNICO' && { tecnicoId: u.id }), ...(f.activas !== undefined && { activa: f.activas }),
    ...((f.desde || f.hasta) && { proximaFecha: { ...(f.desde && { gte: new Date(f.desde) }), ...(f.hasta && { lte: new Date(f.hasta) }) } }),
    ...(f.buscar && { OR: [{ nombre: contiene(f.buscar) }, { equipo: { codigo: contiene(f.buscar) } }] }),
  };
  const [datos, total] = await prisma.$transaction([
    prisma.programacion.findMany({ where, include, orderBy: [{ proximaFecha: 'asc' }, { id: 'asc' }], ...saltar(f) }), prisma.programacion.count({ where }),
  ]);
  return { datos, total, pagina: f.pagina, porPagina: f.porPagina };
}
export const obtener = (id: number, db: Db = prisma) => db.programacion.findUnique({ where: { id }, include });
export const actualizar = (id: number, data: Prisma.ProgramacionUncheckedUpdateInput, db: Db) => db.programacion.update({ where: { id }, data, include });
export const crearVarias = (data: Prisma.ProgramacionCreateManyInput[], db: Db) => db.programacion.createManyAndReturn({ data });
/** Equipos del alcance que no tienen ya una programación activa con el mismo nombre. */
export const equiposDelAlcance = (alcance: Prisma.EquipoWhereInput, nombre: string, db: Db) => db.equipo.findMany({
  where: { ...alcance, estado: { not: 'DADO_DE_BAJA' }, programaciones: { none: { activa: true, nombre: { equals: nombre, mode: 'insensitive' } } } }, select: { id: true },
});
export const activas = () => prisma.programacion.findMany({ where: { activa: true, equipo: { estado: { not: 'DADO_DE_BAJA' } } }, select: { id: true } });
/** Toma la programación en exclusiva; si otro proceso la está usando devuelve null y se salta. */
export async function tomar(id: number, db: Db) {
  const r = await db.$queryRaw<{ id: number }[]>(Prisma.sql`SELECT id FROM programacion WHERE id = ${id} AND activa FOR UPDATE SKIP LOCKED`);
  return r.length ? db.programacion.findUnique({ where: { id }, include: { tecnico: true } }) : null;
}
export const yaGenerada = (programacionId: number, fechaProgramada: Date, db: Db) => db.orden.count({ where: { programacionId, fechaProgramada } });
