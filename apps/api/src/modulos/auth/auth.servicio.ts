import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { config } from '../../config';
import { firmarAcceso, DURACION_ACCESO_S, type UsuarioSesion } from '../../nucleo/autenticacion';
import { auditar } from '../../nucleo/auditar';
import { ErrorApp, invalido, noAutenticado } from '../../nucleo/errores';
import { prisma } from '../../nucleo/prisma';
import * as repo from './auth.repositorio';
import { enviarRecuperacion } from './correo';

const DIA = 86_400_000;
const DURACION_SESION = 14 * DIA;
const INTENTOS_MAX = 5;
const BLOQUEO_MS = 15 * 60_000;
/** Margen para dos pestañas que renuevan a la vez con el mismo token. */
const GRACIA_ROTACION_MS = 30_000;
const GRACIA_NATIVO_MS = DIA;

export const hashClave = (clave: string) => argon2.hash(clave, { type: argon2.argon2id });
const nuevoToken = () => randomBytes(32).toString('base64url');
const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');
/** Se verifica contra este hash cuando el correo no existe, para que ambos casos tarden lo mismo. */
const hashSenuelo = hashClave(nuevoToken());

const publico = (u: Awaited<ReturnType<typeof repo.usuarioPorId>>) => ({
  id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol, telefono: u.telefono,
  area: u.area && { id: u.area.id, nombre: u.area.nombre, sede: u.area.sede.nombre },
});
export type Perfil = ReturnType<typeof publico>;

export async function iniciarSesion(correo: string, clave: string, cliente: string, ip?: string) {
  const u = await repo.usuarioPorCorreo(correo);
  const bloqueado = u?.bloqueadoHasta && u.bloqueadoHasta > new Date();
  const correcta = await argon2.verify(u?.claveHash ?? (await hashSenuelo), clave);
  if (bloqueado) throw new ErrorApp(429, 'CUENTA_BLOQUEADA', 'Demasiados intentos. Espere 15 minutos o restablezca su contraseña.');
  if (!u || !correcta || !u.activo) {
    if (u && !correcta) {
      const { intentosFallidos } = await repo.actualizarUsuario(u.id, { intentosFallidos: { increment: 1 } });
      if (intentosFallidos >= INTENTOS_MAX) {
        await repo.actualizarUsuario(u.id, { intentosFallidos: 0, bloqueadoHasta: new Date(Date.now() + BLOQUEO_MS) });
        await auditar(u.id, 'CUENTA_BLOQUEADA', 'usuario', u.id, undefined, prisma, ip);
      }
    }
    throw noAutenticado('Correo o contraseña incorrectos');
  }
  await repo.actualizarUsuario(u.id, { intentosFallidos: 0, bloqueadoHasta: null });
  const renovacion = nuevoToken();
  const sesion = await repo.crearSesion({ usuarioId: u.id, tokenHash: hashToken(renovacion), cliente, expiraEn: new Date(Date.now() + DURACION_SESION) });
  await auditar(u.id, 'INICIAR_SESION', 'usuario', u.id, { cliente }, prisma, ip);
  return { acceso: firmarAcceso(u.id, sesion.id), expiraEnSegundos: DURACION_ACCESO_S, renovacion, usuario: publico(await repo.usuarioPorId(u.id)) };
}

/** Entrega un acceso nuevo y rota el token de renovación. Reutilizar uno viejo cierra la sesión (pudo ser robado). */
export async function renovar(token: string | undefined) {
  if (!token) throw noAutenticado();
  const hash = hashToken(token);
  const s = await repo.sesionPorToken(hash);
  if (!s || s.revocadaEn || s.expiraEn < new Date() || !s.usuario.activo) throw noAutenticado('La sesión expiró');
  const acceso = { acceso: firmarAcceso(s.usuarioId, s.id), expiraEnSegundos: DURACION_ACCESO_S, usuario: publico(await repo.usuarioPorId(s.usuarioId)) };
  if (s.tokenHash === hash) {
    const nuevo = nuevoToken();
    if (await repo.rotarSesion(s.id, hash, hashToken(nuevo), new Date(Date.now() + DURACION_SESION))) return { ...acceso, renovacion: nuevo };
    return { ...acceso, renovacion: undefined };
  }
  const hace = Date.now() - s.rotadoEn.getTime();
  if (hace < GRACIA_ROTACION_MS && s.cliente === 'web') return { ...acceso, renovacion: undefined };
  // Un móvil puede perder la respuesta por mala señal y volver con el token anterior: se le entrega otro.
  if (hace < GRACIA_NATIVO_MS && s.cliente !== 'web') {
    const nuevo = nuevoToken();
    await repo.reemplazarToken(s.id, hashToken(nuevo));
    return { ...acceso, renovacion: nuevo };
  }
  await repo.revocarSesion(s.id);
  await auditar(s.usuarioId, 'TOKEN_REUTILIZADO', 'usuario', s.usuarioId);
  throw noAutenticado('La sesión se cerró por seguridad');
}

export async function cerrarSesion(token: string | undefined) {
  const s = token && (await repo.sesionPorToken(hashToken(token)));
  if (s) await repo.revocarSesion(s.id);
}

/** Crea un enlace de un solo uso para definir la contraseña. */
export async function crearEnlace(usuarioId: number) {
  const token = nuevoToken();
  await repo.crearRecuperacion(usuarioId, hashToken(token), new Date(Date.now() + 3_600_000));
  return `${config.URL_WEB}/restablecer#${token}`;
}

/** Responde igual exista o no el correo, para no revelar quién tiene cuenta. */
export async function solicitarRecuperacion(correo: string) {
  const u = await repo.usuarioPorCorreo(correo);
  if (!u?.activo) return;
  const enlace = await crearEnlace(u.id);
  if (config.NODE_ENV === 'development' && !config.SMTP_HOST) console.info(`[desarrollo] Enlace de recuperación: ${enlace}`);
  enviarRecuperacion(u.correo, enlace).catch((e: Error) => console.error('No se pudo enviar el correo:', e.message));
}

export async function restablecer(token: string, clave: string) {
  const claveHash = await hashClave(clave);
  await prisma.$transaction(async (tx) => {
    const usuarioId = await repo.consumirRecuperacion(hashToken(token), tx);
    if (!usuarioId) throw invalido('El enlace no es válido o ya venció. Solicite uno nuevo.');
    await repo.actualizarUsuario(usuarioId, { claveHash, intentosFallidos: 0, bloqueadoHasta: null }, tx);
    await repo.revocarTodas(usuarioId, undefined, tx);
    await auditar(usuarioId, 'RESTABLECER_CLAVE', 'usuario', usuarioId, undefined, tx);
  });
}

export async function cambiarClave(usuario: UsuarioSesion, actual: string, nueva: string) {
  const u = await repo.usuarioPorId(usuario.id);
  if (!(await argon2.verify(u.claveHash, actual))) throw invalido('Revise los datos ingresados', { claveActual: 'La contraseña actual no es correcta' });
  await repo.actualizarUsuario(u.id, { claveHash: await hashClave(nueva) });
  await repo.revocarTodas(u.id, usuario.sesionId);
  await auditar(u.id, 'CAMBIAR_CLAVE', 'usuario', u.id);
}

export const perfil = async (id: number) => publico(await repo.usuarioPorId(id));
export async function editarPerfil(id: number, datos: { nombre: string; telefono: string | null }) {
  await repo.actualizarUsuario(id, datos);
  return perfil(id);
}
