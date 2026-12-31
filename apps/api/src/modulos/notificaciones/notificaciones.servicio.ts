import { diasEntre, hitoDeAviso, hoyColombia, numeroOrden, sumarDias, ESTADOS_ABIERTOS, aISO } from '@mantenimiento/shared';
import { prisma } from '../../nucleo/prisma';
import * as repo from './notificaciones.repositorio';

export { listar, marcarLeidas } from './notificaciones.repositorio';

/** Avisa a técnicos, supervisores y administradores de las órdenes por vencer (7, 3 y 1 día, y hoy) y de las vencidas (una vez por semana). */
export async function avisarVencimientos(hoy = hoyColombia()) {
  const ordenes = await prisma.orden.findMany({
    where: { estado: { in: [...ESTADOS_ABIERTOS] }, fechaLimite: { lte: sumarDias(hoy, 7) } }, include: { equipo: { select: { codigo: true } } },
  });
  const admins = await repo.gestores();
  for (const o of ordenes) {
    const dias = diasEntre(hoy, o.fechaLimite!);
    const hito = hitoDeAviso(dias);
    if (!hito) continue;
    const cuando = dias < 0 ? `venció hace ${-dias} día(s)` : dias === 0 ? 'vence hoy' : `vence en ${dias} día(s)`;
    await repo.crear([o.tecnicoId, ...(dias <= 0 ? admins : [])], {
      clave: `venc-${o.id}-${aISO(o.fechaLimite!)}-${hito}`, tipo: 'VENCIMIENTO', ordenId: o.id,
      titulo: dias < 0 ? 'Orden vencida' : 'Orden por vencer', mensaje: `${numeroOrden(o.id)} (${o.equipo.codigo}) ${cuando}: ${o.titulo}`,
    });
  }
}
