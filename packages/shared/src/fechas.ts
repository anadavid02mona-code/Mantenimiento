import type { UnidadFrecuencia } from './catalogos';

/** Las fechas sin hora viajan como AAAA-MM-DD y se calculan en UTC para que no se corran un día. */
export const aISO = (f: Date) => f.toISOString().slice(0, 10);
export const deISO = (s: string) => new Date(`${s.slice(0, 10)}T00:00:00.000Z`);

const OFFSET_COLOMBIA_MS = -5 * 3_600_000; // sin horario de verano

/** Día calendario actual en Colombia, como medianoche UTC. */
export function hoyColombia(ahora = Date.now()): Date {
  return deISO(aISO(new Date(ahora + OFFSET_COLOMBIA_MS)));
}

export function sumarDias(f: Date, dias: number): Date {
  const r = new Date(f);
  r.setUTCDate(r.getUTCDate() + dias);
  return r;
}

export const diasEntre = (desde: Date, hasta: Date) => Math.round((hasta.getTime() - desde.getTime()) / 86_400_000);

/**
 * Siguiente fecha de un mantenimiento preventivo.
 * `diaAncla` es el día del mes elegido al programar: si el mes no lo tiene se
 * usa su último día, sin perder el ancla (31 ene → 28 feb → 31 mar).
 */
export function siguienteFecha(base: Date, valor: number, unidad: UnidadFrecuencia, diaAncla = base.getUTCDate()): Date {
  if (unidad === 'DIAS') return sumarDias(base, valor);
  if (unidad === 'SEMANAS') return sumarDias(base, valor * 7);
  const meses = unidad === 'ANIOS' ? valor * 12 : valor;
  const mes = base.getUTCMonth() + meses;
  const ultimoDia = new Date(Date.UTC(base.getUTCFullYear(), mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(base.getUTCFullYear(), mes, Math.min(diaAncla, ultimoDia)));
}

/**
 * Hito de aviso según los días que faltan. Cada hito se notifica una sola vez;
 * lo vencido se recuerda una vez por semana. Evita una alerta diaria por equipo.
 */
export function hitoDeAviso(diasFalta: number): string | null {
  if (!Number.isFinite(diasFalta)) return null;
  if (diasFalta < 0) return `VENCIDO_S${Math.floor(Math.abs(diasFalta) / 7)}`;
  if (diasFalta === 0) return 'D0';
  if (diasFalta <= 1) return 'D1';
  if (diasFalta <= 3) return 'D3';
  if (diasFalta <= 7) return 'D7';
  return null;
}
