import { aISO, hoyColombia } from '@mantenimiento/shared';

/** Fechas sin hora (límites, garantías): se leen en UTC para no correrse un día. */
export const fecha = (s?: string | null) => (s ? new Date(s).toLocaleDateString('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) : '—');
/** Instantes (creación, historial): hora de Colombia. */
export const fechaHora = (s?: string | null) => (s ? new Date(s).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' }) : '—');
export const dinero = (n: number | string) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(n));
export const hoy = () => aISO(hoyColombia());
export const mes = (aaaaMm: string) => new Date(`${aaaaMm}-01T00:00:00Z`).toLocaleDateString('es-CO', { timeZone: 'UTC', month: 'short', year: '2-digit' });
