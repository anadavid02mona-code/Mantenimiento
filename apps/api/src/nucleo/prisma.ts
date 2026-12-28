import { Prisma, PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
/** Cliente normal o de transacción: los repositorios aceptan cualquiera de los dos. */
export type Db = PrismaClient | Prisma.TransactionClient;
export { Prisma };

/** Página de resultados con el mismo formato en toda la API. */
export interface Pagina<T> { datos: T[]; total: number; pagina: number; porPagina: number }
export const saltar = (p: { pagina: number; porPagina: number }) => ({ skip: (p.pagina - 1) * p.porPagina, take: p.porPagina });
export const contiene = (texto: string) => ({ contains: texto, mode: 'insensitive' as const });
