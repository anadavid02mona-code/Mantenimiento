import type { Rol } from './catalogos';

export const ESTADOS_ORDEN = [
  'PENDIENTE', 'ASIGNADA', 'EN_PROCESO', 'EN_ESPERA_REPUESTO', 'FINALIZADA', 'CERRADA', 'CANCELADA',
] as const;
export type EstadoOrden = (typeof ESTADOS_ORDEN)[number];

export const ESTADOS_ABIERTOS: readonly EstadoOrden[] = ['PENDIENTE', 'ASIGNADA', 'EN_PROCESO', 'EN_ESPERA_REPUESTO'];

/** Estados en los que el técnico puede registrar trabajo, repuestos y evidencias. */
export const ESTADOS_EN_TRABAJO: readonly EstadoOrden[] = ['EN_PROCESO', 'EN_ESPERA_REPUESTO'];

const ADMIN: Rol[] = ['ADMINISTRADOR'];
const ATIENDE: Rol[] = ['ADMINISTRADOR', 'TECNICO'];

/**
 * Máquina de estados de la orden: desde cada estado, a cuáles se puede pasar y
 * qué roles pueden hacerlo. Lo que no aparece aquí está prohibido.
 */
export const TRANSICIONES: Record<EstadoOrden, Partial<Record<EstadoOrden, Rol[]>>> = {
  PENDIENTE: { ASIGNADA: ADMIN, CANCELADA: ADMIN },
  ASIGNADA: { EN_PROCESO: ATIENDE, CANCELADA: ADMIN },
  EN_PROCESO: { EN_ESPERA_REPUESTO: ATIENDE, FINALIZADA: ATIENDE, CANCELADA: ADMIN },
  EN_ESPERA_REPUESTO: { EN_PROCESO: ATIENDE, CANCELADA: ADMIN },
  FINALIZADA: { CERRADA: ADMIN, EN_PROCESO: ADMIN },
  CERRADA: {},
  CANCELADA: {},
};

export function puedeTransicionar(desde: EstadoOrden, hacia: EstadoOrden, rol: Rol): boolean {
  return TRANSICIONES[desde][hacia]?.includes(rol) ?? false;
}

export function transicionesPermitidas(desde: EstadoOrden, rol: Rol): EstadoOrden[] {
  return (Object.keys(TRANSICIONES[desde]) as EstadoOrden[]).filter((h) => puedeTransicionar(desde, h, rol));
}

/** Número visible de la orden, derivado de su id: 12 → OT-00012. */
export const numeroOrden = (id: number) => `OT-${String(id).padStart(5, '0')}`;

interface AvanceOrden { diagnostico: string | null; actividades: readonly unknown[]; checklist: { items: readonly { obligatorio: boolean; cumple: boolean | null }[] } | null }
/** Lo que falta para poder finalizar una orden. Lo exige la API; los clientes lo usan para avisar antes de enviar. */
export function faltaParaFinalizar(o: AvanceOrden): string[] {
  const sinResponder = o.checklist?.items.filter((i) => i.obligatorio && i.cumple === null).length ?? 0;
  return [
    ...(o.diagnostico ? [] : ['el diagnóstico']), ...(o.actividades.length ? [] : ['al menos una actividad']),
    ...(sinResponder ? [`${sinResponder} punto(s) obligatorio(s) de la lista de chequeo`] : []),
  ];
}
