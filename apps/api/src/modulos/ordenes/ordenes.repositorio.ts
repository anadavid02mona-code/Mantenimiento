import { ESTADOS_ABIERTOS, deISO, gestiona, hoyColombia, sumarDias, type EstadoOrden, type Prioridad, type TipoOrden } from '@mantenimiento/shared';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { contiene, prisma, saltar, Prisma, type Db } from '../../nucleo/prisma';

/** Administrador y supervisor: todas. Técnico: las asignadas a él. Usuario: las que salieron de sus solicitudes. */
export function visiblePara(u: UsuarioSesion): Prisma.OrdenWhereInput {
  if (gestiona(u.rol)) return {};
  return u.rol === 'TECNICO' ? { tecnicoId: u.id } : { solicitud: { reportadaPorId: u.id } };
}

export interface Filtros {
  buscar?: string; estado?: EstadoOrden; tipo?: TipoOrden; prioridad?: Prioridad; tecnicoId?: number; sedeId?: number; equipoId?: number;
  abiertas?: boolean; vencidas?: boolean; desde?: string; hasta?: string;
}
/** Las fechas del filtro son días de Colombia (UTC-5) y `creadaEn` es un instante en UTC. */
export const inicioDia = (iso: string) => new Date(deISO(iso).getTime() + 5 * 3_600_000);
export const finDia = (iso: string) => inicioDia(sumarDias(deISO(iso), 1).toISOString());

export function condicion(u: UsuarioSesion, f: Filtros): Prisma.OrdenWhereInput {
  const numero = /^(?:OT-?)?0*(\d{1,9})$/i.exec(f.buscar ?? '')?.[1];
  return { AND: [visiblePara(u), {
    ...(f.tipo && { tipo: f.tipo }), ...(f.prioridad && { prioridad: f.prioridad }), ...(f.tecnicoId && { tecnicoId: f.tecnicoId }),
    ...(f.equipoId && { equipoId: f.equipoId }), ...(f.sedeId && { equipo: { area: { sedeId: f.sedeId } } }),
    ...((f.desde || f.hasta) && { creadaEn: { ...(f.desde && { gte: inicioDia(f.desde) }), ...(f.hasta && { lt: finDia(f.hasta) }) } }),
    ...(f.vencidas && { fechaLimite: { lt: hoyColombia() } }),
  },
  f.estado ? { estado: f.estado } : {},
  f.abiertas || f.vencidas ? { estado: { in: [...ESTADOS_ABIERTOS] } } : {},
  f.buscar ? { OR: [
    { titulo: contiene(f.buscar) }, { equipo: { codigo: contiene(f.buscar) } }, { equipo: { serial: contiene(f.buscar) } }, ...(numero ? [{ id: Number(numero) }] : []),
  ] } : {}] };
}

export const resumen = {
  id: true, tipo: true, prioridad: true, estado: true, titulo: true, fechaLimite: true, creadaEn: true, finalizadaEn: true, tecnicoId: true, actualizadaEn: true,
  tecnico: { select: { id: true, nombre: true } },
  equipo: { select: { id: true, codigo: true, marca: true, modelo: true, area: { select: { nombre: true, sede: { select: { nombre: true } } } } } },
} satisfies Prisma.OrdenSelect;

export async function listar(u: UsuarioSesion, f: Filtros & { pagina: number; porPagina: number }) {
  const where = condicion(u, f);
  const [datos, total] = await prisma.$transaction([
    prisma.orden.findMany({ where, select: resumen, orderBy: { id: 'desc' }, ...saltar(f) }), prisma.orden.count({ where }),
  ]);
  return { datos, total, pagina: f.pagina, porPagina: f.porPagina };
}

const detalle = {
  equipo: { include: { tipo: { select: { nombre: true } }, area: { select: { nombre: true, sede: { select: { nombre: true } } } }, responsable: { select: { nombre: true } } } },
  tecnico: { select: { id: true, nombre: true } }, creadaPor: { select: { nombre: true } },
  solicitud: { select: { id: true, descripcion: true, reportadaPorId: true, reportadaPor: { select: { nombre: true } } } },
  programacion: { select: { id: true, nombre: true } },
  historial: { orderBy: { id: 'asc' }, include: { usuario: { select: { nombre: true } } } },
  actividades: { orderBy: { id: 'asc' }, include: { usuario: { select: { nombre: true } } } },
  plantilla: { select: { nombre: true, items: { orderBy: { posicion: 'asc' } } } }, respuestas: true,
  movimientos: { orderBy: { id: 'asc' }, include: { repuesto: { select: { id: true, codigo: true, nombre: true, unidad: true } } } },
  archivos: { orderBy: { creadoEn: 'asc' }, select: { id: true, categoria: true, nombre: true, creadoEn: true } },
} satisfies Prisma.OrdenInclude;
export type OrdenCompleta = Prisma.OrdenGetPayload<{ include: typeof detalle }>;

export const obtener = (u: UsuarioSesion, id: number, db: Db = prisma) => db.orden.findFirst({ where: { AND: [{ id }, visiblePara(u)] }, include: detalle });
export const completasDe = (u: UsuarioSesion) =>
  prisma.orden.findMany({ where: { AND: [visiblePara(u), { estado: { in: ['ASIGNADA', 'EN_PROCESO', 'EN_ESPERA_REPUESTO'] } }] }, include: detalle, orderBy: [{ fechaLimite: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }], take: 100 });

/** Bloquea la orden durante la transacción, para que dos cambios simultáneos se apliquen uno después del otro. */
export async function bloquear(u: UsuarioSesion, id: number, db: Db) {
  await db.$queryRaw(Prisma.sql`SELECT id FROM orden WHERE id = ${id} FOR UPDATE`);
  return obtener(u, id, db);
}
export const crear = (data: Prisma.OrdenUncheckedCreateInput, db: Db) => db.orden.create({ data });
export const actualizar = (id: number, data: Prisma.OrdenUncheckedUpdateInput, db: Db) => db.orden.update({ where: { id }, data });
export const anotarHistorial = (data: Prisma.HistorialOrdenUncheckedCreateInput, db: Db) => db.historialOrden.create({ data });
export const otrasEnTrabajo = (equipoId: number, ordenId: number, db: Db) =>
  db.orden.count({ where: { equipoId, id: { not: ordenId }, estado: { in: ['EN_PROCESO', 'EN_ESPERA_REPUESTO'] } } });
