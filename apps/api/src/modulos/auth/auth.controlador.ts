import type { cambiarClaveEsquema, loginEsquema, perfilEsquema, recuperarEsquema, restablecerEsquema } from '@mantenimiento/shared';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { config } from '../../config';
import type { Contexto } from '../../nucleo/ruta';
import * as servicio from './auth.servicio';

const COOKIE = 'renovacion';
const opciones = { httpOnly: true, secure: config.produccion, sameSite: 'strict' as const, path: '/api/auth' };
/** Escritorio y móvil guardan el token en el almacenamiento seguro del sistema; la web solo lo recibe en una cookie que JavaScript no puede leer. */
const clienteNativo = (req: Request) => (['escritorio', 'movil'].includes(req.header('X-Cliente') ?? '') ? req.header('X-Cliente')! : null);

function entregar<T extends { renovacion?: string }>(req: Request, res: Response, { renovacion, ...datos }: T) {
  if (clienteNativo(req)) return { ...datos, renovacion };
  if (renovacion) res.cookie(COOKIE, renovacion, { ...opciones, maxAge: 14 * 86_400_000 });
  return datos;
}
const tokenDe = (req: Request): string | undefined => (clienteNativo(req) ? req.body?.renovacion : req.cookies?.[COOKIE]);

export const login = async ({ req, res, cuerpo }: Contexto<z.output<typeof loginEsquema>>) =>
  entregar(req, res, await servicio.iniciarSesion(cuerpo.correo, cuerpo.clave, clienteNativo(req) ?? 'web', req.ip));
export const renovar = async ({ req, res }: Contexto) => entregar(req, res, await servicio.renovar(tokenDe(req)));
export async function salir({ req, res }: Contexto) {
  await servicio.cerrarSesion(tokenDe(req));
  res.clearCookie(COOKIE, opciones);
}
export const recuperar = async ({ cuerpo }: Contexto<z.output<typeof recuperarEsquema>>) => {
  await servicio.solicitarRecuperacion(cuerpo.correo);
  return { mensaje: 'Si el correo tiene una cuenta activa, recibirá un enlace para crear una contraseña nueva.' };
};
export const restablecer = ({ cuerpo }: Contexto<z.output<typeof restablecerEsquema>>) => servicio.restablecer(cuerpo.token, cuerpo.clave);
export const perfil = ({ usuario }: Contexto) => servicio.perfil(usuario.id);
export const editarPerfil = ({ usuario, cuerpo }: Contexto<z.output<typeof perfilEsquema>>) => servicio.editarPerfil(usuario.id, cuerpo);
export const cambiarClave = ({ usuario, cuerpo }: Contexto<z.output<typeof cambiarClaveEsquema>>) =>
  servicio.cambiarClave(usuario, cuerpo.claveActual, cuerpo.claveNueva);
