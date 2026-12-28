import { prisma, Prisma } from '../../nucleo/prisma';

export interface Filtro { desde: Date; hasta: Date; hoy: Date; sedeId?: number; tecnicoId?: number }

const sede = (f: Filtro) => (f.sedeId ? Prisma.sql`AND a.sede_id = ${f.sedeId}` : Prisma.empty);
const tecnico = (f: Filtro) => (f.tecnicoId ? Prisma.sql`AND o.tecnico_id = ${f.tecnicoId}` : Prisma.empty);
const ORDENES = Prisma.sql`FROM orden o JOIN equipo e ON e.id = o.equipo_id JOIN area a ON a.id = e.area_id`;
const ABIERTA = Prisma.sql`o.estado IN ('PENDIENTE', 'ASIGNADA', 'EN_PROCESO', 'EN_ESPERA_REPUESTO')`;
/**
 * Las columnas guardan UTC sin zona. Se comparan contra texto con tipo explícito: si se enviara
 * un Date, PostgreSQL lo convertiría a la zona horaria de la sesión y correría el día.
 */
const instante = (d: Date) => Prisma.sql`${d.toISOString().slice(0, -1)}::timestamp`;
const dia = (d: Date) => Prisma.sql`${d.toISOString().slice(0, 10)}::date`;
const enPeriodo = (campo: Prisma.Sql, f: Filtro) => Prisma.sql`${campo} >= ${instante(f.desde)} AND ${campo} < ${instante(f.hasta)}`;

export const equipos = async (f: Filtro) => (await prisma.$queryRaw<{ total: number; operativos: number; enMantenimiento: number }[]>`
  SELECT count(*)::int AS total, count(*) FILTER (WHERE e.estado = 'OPERATIVO')::int AS operativos,
         count(*) FILTER (WHERE e.estado = 'EN_MANTENIMIENTO')::int AS "enMantenimiento"
  FROM equipo e JOIN area a ON a.id = e.area_id WHERE e.estado <> 'DADO_DE_BAJA' ${sede(f)}`)[0]!;

/** Situación actual: no depende del periodo. */
export const pendientes = async (f: Filtro) => (await prisma.$queryRaw<{ abiertas: number; vencidas: number }[]>`
  SELECT count(*)::int AS abiertas, count(*) FILTER (WHERE o.fecha_limite < ${dia(f.hoy)})::int AS vencidas
  ${ORDENES} WHERE ${ABIERTA} ${sede(f)} ${tecnico(f)}`)[0]!;

/** Preventivos que debían hacerse en el periodo: cuántos se terminaron a más tardar en su fecha límite. */
export const cumplimiento = async (f: Filtro) => (await prisma.$queryRaw<{ programados: number; cumplidos: number }[]>`
  SELECT count(*)::int AS programados,
         count(*) FILTER (WHERE (o.finalizada_en AT TIME ZONE 'UTC' AT TIME ZONE 'America/Bogota')::date <= o.fecha_limite)::int AS cumplidos
  ${ORDENES} WHERE o.tipo = 'PREVENTIVO' AND o.estado <> 'CANCELADA' AND o.fecha_limite < ${dia(f.hoy)}
    AND (o.fecha_limite + interval '5 hours') >= ${instante(f.desde)} AND (o.fecha_limite + interval '5 hours') < ${instante(f.hasta)} ${sede(f)} ${tecnico(f)}`)[0]!;

/** Horas entre el inicio del trabajo y su finalización, en correctivos. */
export const tiempoReparacion = async (f: Filtro) => (await prisma.$queryRaw<{ horas: number | null }[]>`
  SELECT (avg(extract(epoch FROM o.finalizada_en - o.iniciada_en)) / 3600)::float AS horas
  ${ORDENES} WHERE o.tipo = 'CORRECTIVO' AND o.estado IN ('FINALIZADA', 'CERRADA') AND ${enPeriodo(Prisma.sql`o.finalizada_en`, f)} ${sede(f)} ${tecnico(f)}`)[0]!.horas;

/** Mano de obra más repuestos (salidas menos devoluciones) de las órdenes terminadas en el periodo. */
export const costo = async (f: Filtro) => (await prisma.$queryRaw<{ costo: number }[]>`
  SELECT coalesce(sum(o.costo_mano_obra + coalesce(r.costo, 0)), 0)::float AS costo
  ${ORDENES} LEFT JOIN LATERAL (SELECT -sum(m.cantidad * m.costo_unitario) AS costo FROM movimiento_repuesto m WHERE m.orden_id = o.id) r ON true
  WHERE o.estado IN ('FINALIZADA', 'CERRADA') AND ${enPeriodo(Prisma.sql`o.finalizada_en`, f)} ${sede(f)} ${tecnico(f)}`)[0]!.costo;

export const porEstado = (f: Filtro) => prisma.$queryRaw<{ estado: string; total: number }[]>`
  SELECT o.estado::text AS estado, count(*)::int AS total ${ORDENES} WHERE ${enPeriodo(Prisma.sql`o.creada_en`, f)} ${sede(f)} ${tecnico(f)} GROUP BY 1`;

export const porMes = (f: Filtro) => prisma.$queryRaw<{ mes: string; preventivo: number; correctivo: number }[]>`
  SELECT to_char(o.creada_en AT TIME ZONE 'UTC' AT TIME ZONE 'America/Bogota', 'YYYY-MM') AS mes,
         count(*) FILTER (WHERE o.tipo = 'PREVENTIVO')::int AS preventivo, count(*) FILTER (WHERE o.tipo = 'CORRECTIVO')::int AS correctivo
  ${ORDENES} WHERE o.estado <> 'CANCELADA' AND ${enPeriodo(Prisma.sql`o.creada_en`, f)} ${sede(f)} ${tecnico(f)} GROUP BY 1 ORDER BY 1`;

export const masFallas = (f: Filtro) => prisma.$queryRaw<{ id: number; codigo: string; equipo: string; fallas: number }[]>`
  SELECT e.id, e.codigo, e.marca || ' ' || e.modelo AS equipo, count(*)::int AS fallas
  ${ORDENES} WHERE o.tipo = 'CORRECTIVO' AND o.estado <> 'CANCELADA' AND ${enPeriodo(Prisma.sql`o.creada_en`, f)} ${sede(f)} ${tecnico(f)}
  GROUP BY e.id ORDER BY fallas DESC, e.codigo LIMIT 8`;

export const cargaPorTecnico = (f: Filtro) => prisma.$queryRaw<{ id: number; tecnico: string; abiertas: number; terminadas: number }[]>`
  SELECT t.id, t.nombre AS tecnico, count(*) FILTER (WHERE ${ABIERTA})::int AS abiertas,
         count(*) FILTER (WHERE o.estado IN ('FINALIZADA', 'CERRADA') AND ${enPeriodo(Prisma.sql`o.finalizada_en`, f)})::int AS terminadas
  ${ORDENES} JOIN usuario t ON t.id = o.tecnico_id WHERE true ${sede(f)} ${tecnico(f)} GROUP BY t.id ORDER BY abiertas DESC, t.nombre LIMIT 12`;

export const proximos = (f: Filtro) => prisma.programacion.findMany({
  where: { activa: true, ...(f.tecnicoId && { tecnicoId: f.tecnicoId }), equipo: { estado: { not: 'DADO_DE_BAJA' }, ...(f.sedeId && { area: { sedeId: f.sedeId } }) } },
  orderBy: [{ proximaFecha: 'asc' }, { id: 'asc' }], take: 8,
  select: { id: true, nombre: true, proximaFecha: true, equipo: { select: { id: true, codigo: true } }, tecnico: { select: { nombre: true } } },
});
export const vencidas = (f: Filtro) => prisma.orden.findMany({
  where: { estado: { in: ['PENDIENTE', 'ASIGNADA', 'EN_PROCESO', 'EN_ESPERA_REPUESTO'] }, fechaLimite: { lt: f.hoy }, ...(f.tecnicoId && { tecnicoId: f.tecnicoId }), ...(f.sedeId && { equipo: { area: { sedeId: f.sedeId } } }) },
  orderBy: { fechaLimite: 'asc' }, take: 8, select: { id: true, titulo: true, fechaLimite: true, equipo: { select: { codigo: true } } },
});
export const stockBajo = () => prisma.repuesto.findMany({
  where: { activo: true, existencias: { lte: prisma.repuesto.fields.stockMinimo } }, orderBy: { nombre: 'asc' }, take: 8, select: { id: true, nombre: true, existencias: true, stockMinimo: true },
});
export const solicitudesPorEstado = (reportadaPorId?: number) =>
  prisma.solicitud.groupBy({ by: ['estado'], where: { reportadaPorId }, _count: true, orderBy: { estado: 'asc' } });
