import { prisma, type Db } from '../../nucleo/prisma';

const include = { tipoEquipo: { select: { nombre: true } }, items: { where: { activo: true }, orderBy: { posicion: 'asc' as const }, select: { id: true, texto: true, obligatorio: true } } };
export const listar = () => prisma.plantillaChecklist.findMany({ include, orderBy: { nombre: 'asc' } });
export const obtener = (id: number, db: Db) => db.plantillaChecklist.findUnique({ where: { id }, include: { items: { include: { _count: { select: { respuestas: true } } } } } });
export const conItems = (id: number, db: Db) => db.plantillaChecklist.findUniqueOrThrow({ where: { id }, include });
export const activaPara = async (tipoEquipoId: number, db: Db) =>
  (await db.plantillaChecklist.findFirst({ where: { tipoEquipoId, activo: true }, orderBy: { id: 'asc' }, select: { id: true } }))?.id ?? null;
