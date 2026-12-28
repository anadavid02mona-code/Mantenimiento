import { contiene, prisma, saltar, Prisma, type Db } from '../../nucleo/prisma';

export async function listar(f: { pagina: number; porPagina: number; buscar?: string; bajos?: boolean; activos?: boolean }) {
  const where: Prisma.RepuestoWhereInput = {
    ...(f.activos && { activo: true }), ...(f.buscar && { OR: [{ nombre: contiene(f.buscar) }, { codigo: contiene(f.buscar) }] }),
    ...(f.bajos && { activo: true, existencias: { lte: prisma.repuesto.fields.stockMinimo } }),
  };
  const [datos, total] = await prisma.$transaction([
    prisma.repuesto.findMany({ where, orderBy: { nombre: 'asc' }, ...saltar(f) }), prisma.repuesto.count({ where }),
  ]);
  return { datos, total, pagina: f.pagina, porPagina: f.porPagina };
}
export const crear = (data: Prisma.RepuestoCreateInput) => prisma.repuesto.create({ data });
export const actualizar = (id: number, data: Prisma.RepuestoUpdateInput) => prisma.repuesto.update({ where: { id }, data });
export const movimientos = (repuestoId: number) => prisma.movimientoRepuesto.findMany({
  where: { repuestoId }, orderBy: { id: 'desc' }, take: 100, include: { usuario: { select: { nombre: true } } },
});
/** Bloquea la fila hasta terminar la transacción: dos técnicos no pueden gastar la misma unidad. */
export async function bloquear(id: number, db: Db) {
  await db.$queryRaw(Prisma.sql`SELECT id FROM repuesto WHERE id = ${id} FOR UPDATE`);
  return db.repuesto.findUnique({ where: { id } });
}
export const guardarMovimiento = async (data: Prisma.MovimientoRepuestoUncheckedCreateInput, db: Db) => {
  await db.repuesto.update({ where: { id: data.repuestoId }, data: { existencias: data.saldo } });
  return db.movimientoRepuesto.create({ data });
};
export const usadosEnOrden = async (ordenId: number, repuestoId: number, db: Db) =>
  -((await db.movimientoRepuesto.aggregate({ where: { ordenId, repuestoId }, _sum: { cantidad: true } }))._sum.cantidad ?? 0);
/** Costo con el que salió el repuesto, para devolverlo al mismo valor. */
export const costoDeSalida = async (ordenId: number, repuestoId: number, db: Db) =>
  (await db.movimientoRepuesto.findFirst({ where: { ordenId, repuestoId, tipo: 'SALIDA' }, orderBy: { id: 'desc' } }))?.costoUnitario;
