import { paginacionEsquema, rangoEsquema } from '@mantenimiento/shared';
import { z } from 'zod';
import { contiene, prisma, saltar, type Prisma } from '../../nucleo/prisma';
import { crearModulo } from '../../nucleo/ruta';
import { finDia, inicioDia } from '../ordenes/ordenes.repositorio';

const consulta = paginacionEsquema.extend({ ...rangoEsquema.pick({ desde: true, hasta: true }).shape, entidad: z.string().max(40).optional() });

/** Módulo de solo lectura: no necesita más capas. Los registros los escribe nucleo/auditar.ts. */
async function listar(f: z.output<typeof consulta>) {
  const where: Prisma.AuditoriaWhereInput = {
    ...(f.entidad && { entidad: f.entidad }), ...((f.desde || f.hasta) && { creadaEn: { ...(f.desde && { gte: inicioDia(f.desde) }), ...(f.hasta && { lt: finDia(f.hasta) }) } }),
    ...(f.buscar && { OR: [{ accion: contiene(f.buscar) }, { usuario: { nombre: contiene(f.buscar) } }] }),
  };
  const [datos, total] = await prisma.$transaction([
    prisma.auditoria.findMany({ where, include: { usuario: { select: { nombre: true } } }, orderBy: { id: 'desc' }, ...saltar(f) }), prisma.auditoria.count({ where }),
  ]);
  return { datos, total, pagina: f.pagina, porPagina: f.porPagina };
}
const m = crearModulo('Auditoría', '/api/auditoria');
m.ruta('get', '', { resumen: 'Consultar acciones registradas', acceso: ['ADMINISTRADOR'], consulta }, ({ consulta: f }) => listar(f));
export default m;
