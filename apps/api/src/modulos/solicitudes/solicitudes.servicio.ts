import type { convertirSolicitudEsquema, solicitudEsquema } from '@mantenimiento/shared';
import type { z } from 'zod';
import { auditar } from '../../nucleo/auditar';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { conflicto } from '../../nucleo/errores';
import { prisma } from '../../nucleo/prisma';
import { obtener as obtenerEquipo } from '../equipos/equipos.servicio';
import { administradores, crear as notificar } from '../notificaciones/notificaciones.repositorio';
import { crearOrden, obtener as obtenerOrden } from '../ordenes/ordenes.servicio';
import * as repo from './solicitudes.repositorio';

export { listar } from './solicitudes.repositorio';
const yaAtendida = () => conflicto('La solicitud no existe o ya fue atendida');

export async function crear(u: UsuarioSesion, d: z.output<typeof solicitudEsquema>) {
  const equipo = await obtenerEquipo(u, d.equipoId); // solo sobre equipos que puede ver
  if (equipo.estado === 'DADO_DE_BAJA') throw conflicto('El equipo está dado de baja');
  return prisma.$transaction(async (tx) => {
    const s = await repo.crear({ ...d, reportadaPorId: u.id }, tx);
    await notificar(await administradores(tx), { clave: `sol-${s.id}`, tipo: 'SOLICITUD', titulo: 'Nueva solicitud de falla', mensaje: `${equipo.codigo}: ${s.titulo}` }, tx);
    await auditar(u.id, 'CREAR', 'solicitud', s.id, { equipo: equipo.codigo }, tx);
    return s;
  });
}

export const convertir = (u: UsuarioSesion, id: number, d: z.output<typeof convertirSolicitudEsquema>) => prisma.$transaction(async (tx) => {
  const s = await repo.resolver(id, { estado: 'CONVERTIDA' }, tx);
  if (!s) throw yaAtendida();
  const o = await crearOrden(tx, u.id, { ...d, tipo: 'CORRECTIVO', titulo: s.titulo, descripcion: s.descripcion, equipoId: s.equipoId }, { solicitudId: id });
  await notificar([s.reportadaPorId], { clave: `sol-${id}-convertida`, tipo: 'SOLICITUD', ordenId: o.id, titulo: 'Solicitud aceptada', mensaje: `Su reporte «${s.titulo}» ya tiene una orden de trabajo` }, tx);
  await auditar(u.id, 'CONVERTIR', 'solicitud', id, { ordenId: o.id }, tx);
  return obtenerOrden(u, o.id, tx);
});

export const rechazar = (u: UsuarioSesion, id: number, motivo: string) => prisma.$transaction(async (tx) => {
  const s = await repo.resolver(id, { estado: 'RECHAZADA', motivoRechazo: motivo }, tx);
  if (!s) throw yaAtendida();
  await notificar([s.reportadaPorId], { clave: `sol-${id}-rechazada`, tipo: 'SOLICITUD', titulo: 'Solicitud rechazada', mensaje: `«${s.titulo}»: ${motivo}`.slice(0, 500) }, tx);
  await auditar(u.id, 'RECHAZAR', 'solicitud', id, { motivo }, tx);
  return s;
});
