import type { usuarioEsquema } from '@mantenimiento/shared';
import { randomBytes } from 'node:crypto';
import type { z } from 'zod';
import { auditar } from '../../nucleo/auditar';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { conflicto, noEncontrado } from '../../nucleo/errores';
import { prisma } from '../../nucleo/prisma';
import { revocarTodas } from '../auth/auth.repositorio';
import { crearEnlace, hashClave } from '../auth/auth.servicio';
import { hayCorreo, enviarRecuperacion } from '../auth/correo';
import * as repo from './usuarios.repositorio';

type Datos = z.output<typeof usuarioEsquema>;
export { listar, opciones } from './usuarios.repositorio';

/** El usuario nuevo no recibe una contraseña conocida por nadie: la define con un enlace de un solo uso. */
export async function crear(quien: UsuarioSesion, datos: Datos) {
  const u = await repo.crear({ ...datos, claveHash: await hashClave(randomBytes(32).toString('hex')) });
  await auditar(quien.id, 'CREAR', 'usuario', u.id, { rol: u.rol });
  return { usuario: u, ...(await enlaceDeAcceso(quien, u.id)) };
}

export async function actualizar(quien: UsuarioSesion, id: number, datos: Datos) {
  return prisma.$transaction(async (tx) => {
    const antes = await repo.obtener(id, tx);
    if (!antes) throw noEncontrado('Usuario');
    const dejaAdmin = antes.rol === 'ADMINISTRADOR' && (datos.rol !== 'ADMINISTRADOR' || !datos.activo);
    if (dejaAdmin && !(await repo.otrosAdministradores(id, tx))) throw conflicto('Debe quedar al menos un administrador activo');
    const dejaTecnico = antes.rol === 'TECNICO' && (datos.rol !== 'TECNICO' || !datos.activo);
    const abiertas = dejaTecnico ? await repo.ordenesAbiertas(id, tx) : 0;
    if (abiertas) throw conflicto(`El técnico tiene ${abiertas} órdenes abiertas. Reasígnelas primero.`);
    const u = await repo.actualizar(id, datos, tx);
    if (!datos.activo) await revocarTodas(id, undefined, tx);
    await auditar(quien.id, 'ACTUALIZAR', 'usuario', id, { antes: { rol: antes.rol, activo: antes.activo }, despues: { rol: u.rol, activo: u.activo } }, tx);
    return u;
  });
}

/** Envía el enlace por correo o, si no hay servidor de correo, se lo muestra al administrador. */
export async function enlaceDeAcceso(quien: UsuarioSesion, id: number) {
  const u = await repo.obtener(id);
  if (!u?.activo) throw noEncontrado('Usuario activo');
  const enlace = await crearEnlace(id);
  await auditar(quien.id, 'GENERAR_ENLACE_CLAVE', 'usuario', id);
  if (hayCorreo) {
    const enviado = await enviarRecuperacion(u.correo, enlace).then(() => true, () => false);
    if (enviado) return { enviado: true, enlace: null };
  }
  return { enviado: false, enlace };
}
