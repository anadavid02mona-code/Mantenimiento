import { prisma, type Db, type Prisma } from './prisma';

/** Registra una acción importante. Dentro de una transacción, pase `db` para que se guarde o se revierta junto con ella. */
export async function auditar(
  usuarioId: number | null, accion: string, entidad: string, entidadId: number | string | null,
  detalle?: Prisma.InputJsonValue, db: Db = prisma, ip?: string,
) {
  await db.auditoria.create({
    data: { usuarioId, accion, entidad, entidadId: entidadId === null ? null : String(entidadId), detalle, ip },
  });
}
