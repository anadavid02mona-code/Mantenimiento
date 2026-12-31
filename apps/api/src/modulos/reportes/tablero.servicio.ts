import { aISO, deISO, gestiona, hoyColombia, numeroOrden } from '@mantenimiento/shared';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { prisma } from '../../nucleo/prisma';
import { visiblePara } from '../equipos/equipos.repositorio';
import { finDia, inicioDia } from '../ordenes/ordenes.repositorio';
import * as repo from './tablero.repositorio';

export interface Consulta { desde?: string; hasta?: string; sedeId?: number; tecnicoId?: number }

/** Cada rol recibe su propio tablero: el servidor decide qué datos salen, no la pantalla. */
export async function tablero(u: UsuarioSesion, c: Consulta) {
  const hoy = hoyColombia();
  const hasta = c.hasta ?? aISO(hoy);
  const h = deISO(hasta);
  const desde = c.desde ?? aISO(new Date(Date.UTC(h.getUTCFullYear(), h.getUTCMonth() - 5, 1)));

  if (u.rol === 'USUARIO') {
    const [equipos, enMantenimiento, solicitudes, recientes] = await Promise.all([
      prisma.equipo.count({ where: visiblePara(u) }), prisma.equipo.count({ where: { AND: [visiblePara(u), { estado: 'EN_MANTENIMIENTO' }] } }), repo.solicitudesPorEstado(u.id),
      prisma.solicitud.findMany({ where: { reportadaPorId: u.id }, orderBy: { id: 'desc' }, take: 6, select: { id: true, titulo: true, estado: true, creadaEn: true, equipo: { select: { codigo: true } }, orden: { select: { id: true, estado: true } } } }),
    ]);
    return { rol: u.rol, equipos, enMantenimiento, solicitudes: solicitudes.map((s) => ({ estado: s.estado, total: s._count })), recientes };
  }

  const gestor = gestiona(u.rol);
  const f: repo.Filtro = { desde: inicioDia(desde), hasta: finDia(hasta), hoy, sedeId: c.sedeId, tecnicoId: gestor ? c.tecnicoId : u.id };
  const [pendientes, cumplimiento, horas, porEstado, porMes, masFallas, proximos, vencidas] = await Promise.all([
    repo.pendientes(f), repo.cumplimiento(f), repo.tiempoReparacion(f), repo.porEstado(f), repo.porMes(f), repo.masFallas(f), repo.proximos(f), repo.vencidas(f),
  ]);
  const gestion = gestor && (await Promise.all([repo.equipos(f), repo.costo(f), repo.cargaPorTecnico(f), repo.stockBajo(), prisma.solicitud.count({ where: { estado: 'PENDIENTE' } })]));
  return {
    rol: u.rol, periodo: { desde, hasta }, ...pendientes,
    cumplimientoPreventivo: cumplimiento.programados ? Math.round((cumplimiento.cumplidos / cumplimiento.programados) * 100) : null, preventivos: cumplimiento,
    horasReparacion: horas === null ? null : Math.round(horas * 10) / 10, porEstado, porMes, masFallas,
    proximos, vencidasLista: vencidas.map((o) => ({ ...o, numero: numeroOrden(o.id) })),
    ...(gestion && { equipos: gestion[0], costo: gestion[1], cargaPorTecnico: gestion[2], stockBajo: gestion[3], solicitudesPendientes: gestion[4] }),
  };
}
