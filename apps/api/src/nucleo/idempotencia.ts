import type { Request, Response } from 'express';
import { z } from 'zod';
import { ErrorApp, invalido } from './errores';
import { Prisma, prisma } from './prisma';

const RESERVA_MS = 60_000;

/**
 * El móvil reenvía lo que hizo sin conexión con la cabecera Idempotency-Key.
 * Si esa petición ya se aplicó, se devuelve la respuesta guardada en vez de repetirla.
 * @returns true si ya se respondió.
 */
export async function atenderRepetida(req: Request, res: Response, usuarioId: number): Promise<boolean> {
  const clave = req.header('Idempotency-Key');
  if (!clave) return false;
  if (!z.uuid().safeParse(clave).success) throw invalido('Idempotency-Key debe ser un UUID');
  const ruta = `${req.method} ${req.originalUrl.split('?')[0]}`.slice(0, 200);
  const llave = { clave_usuarioId: { clave, usuarioId } };

  try {
    await prisma.peticionIdempotente.create({ data: { clave, usuarioId, ruta } });
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
    const previa = await prisma.peticionIdempotente.findUniqueOrThrow({ where: llave });
    if (previa.ruta !== ruta) throw invalido('Esa clave ya se usó en otra petición');
    if (previa.estadoHttp) {
      res.status(previa.estadoHttp).json(previa.respuesta);
      return true;
    }
    // Reserva viva: la primera petición sigue en curso. Vencida: aquella se cortó y se puede reintentar.
    const { count } = await prisma.peticionIdempotente.updateMany({
      where: { clave, usuarioId, estadoHttp: null, creadaEn: { lt: new Date(Date.now() - RESERVA_MS) } }, data: { creadaEn: new Date() },
    });
    if (!count) throw new ErrorApp(425, 'EN_CURSO', 'La petición todavía se está procesando');
  }
  res.locals.idempotencia = llave;
  return false;
}

export async function guardarRespuesta(res: Response, estadoHttp: number, respuesta: unknown) {
  if (!res.locals.idempotencia) return;
  await prisma.peticionIdempotente.update({
    where: res.locals.idempotencia, data: { estadoHttp, respuesta: JSON.parse(JSON.stringify(respuesta ?? null)) ?? Prisma.JsonNull },
  });
}

/** Si la petición falla no se aplicó nada: se libera la clave para poder reintentar. */
export async function liberarClave(res: Response) {
  if (res.locals.idempotencia) await prisma.peticionIdempotente.delete({ where: res.locals.idempotencia }).catch(() => {});
}
