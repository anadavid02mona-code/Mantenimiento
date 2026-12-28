import type { Rol } from '@mantenimiento/shared';
import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { noAutenticado } from './errores';
import { prisma } from './prisma';

export interface UsuarioSesion { id: number; nombre: string; rol: Rol; areaId: number | null; sesionId: string }

export const DURACION_ACCESO_S = 15 * 60;

export const firmarAcceso = (usuarioId: number, sesionId: string) =>
  jwt.sign({ sid: sesionId }, config.JWT_SECRETO, { subject: String(usuarioId), algorithm: 'HS256', expiresIn: DURACION_ACCESO_S });

/** Valida el token y consulta el usuario: un cambio de rol o una baja se aplican de inmediato. */
export async function autenticar(req: Request): Promise<UsuarioSesion> {
  const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
  if (!token) throw noAutenticado();
  let datos: jwt.JwtPayload;
  try {
    datos = jwt.verify(token, config.JWT_SECRETO, { algorithms: ['HS256'] }) as jwt.JwtPayload;
  } catch {
    throw noAutenticado('La sesión expiró');
  }
  const sesion = await prisma.sesion.findUnique({ where: { id: String(datos.sid) }, include: { usuario: true } });
  if (!sesion || sesion.revocadaEn || sesion.expiraEn < new Date() || !sesion.usuario.activo) throw noAutenticado('La sesión ya no es válida');
  const { id, nombre, rol, areaId } = sesion.usuario;
  return { id, nombre, rol, areaId, sesionId: sesion.id };
}
