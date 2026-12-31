/** Valores fijos del dominio, iguales en la API y en los tres clientes. */
export const ROLES = ['ADMINISTRADOR', 'SUPERVISOR', 'TECNICO', 'USUARIO'] as const;
export type Rol = (typeof ROLES)[number];
/** Quienes gestionan el mantenimiento: crean, asignan y cierran órdenes. La configuración es solo del administrador. */
export const GESTION: Rol[] = ['ADMINISTRADOR', 'SUPERVISOR'];
export const PERSONAL: Rol[] = [...GESTION, 'TECNICO'];
export const gestiona = (rol: Rol) => GESTION.includes(rol);

export const ESTADOS_EQUIPO = ['OPERATIVO', 'EN_MANTENIMIENTO', 'FUERA_DE_SERVICIO', 'DADO_DE_BAJA'] as const;
export type EstadoEquipo = (typeof ESTADOS_EQUIPO)[number];

export const TIPOS_ORDEN = ['PREVENTIVO', 'CORRECTIVO'] as const;
export type TipoOrden = (typeof TIPOS_ORDEN)[number];

export const PRIORIDADES = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] as const;
export type Prioridad = (typeof PRIORIDADES)[number];

export const ESTADOS_SOLICITUD = ['PENDIENTE', 'CONVERTIDA', 'RECHAZADA'] as const;
export type EstadoSolicitud = (typeof ESTADOS_SOLICITUD)[number];

export const UNIDADES_FRECUENCIA = ['DIAS', 'SEMANAS', 'MESES', 'ANIOS'] as const;
export type UnidadFrecuencia = (typeof UNIDADES_FRECUENCIA)[number];

export const TIPOS_MOVIMIENTO = ['ENTRADA', 'SALIDA', 'DEVOLUCION', 'AJUSTE'] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

/** Texto para mostrar cada valor. */
export const ETIQUETAS: Record<string, string> = {
  ADMINISTRADOR: 'Administrador', SUPERVISOR: 'Supervisor', TECNICO: 'Técnico', USUARIO: 'Usuario',
  OPERATIVO: 'Operativo', EN_MANTENIMIENTO: 'En mantenimiento', FUERA_DE_SERVICIO: 'Fuera de servicio', DADO_DE_BAJA: 'Dado de baja',
  PREVENTIVO: 'Preventivo', CORRECTIVO: 'Correctivo',
  BAJA: 'Baja', MEDIA: 'Media', ALTA: 'Alta', CRITICA: 'Crítica',
  PENDIENTE: 'Pendiente', ASIGNADA: 'Asignada', EN_PROCESO: 'En proceso', EN_ESPERA_REPUESTO: 'En espera de repuesto',
  FINALIZADA: 'Finalizada', CERRADA: 'Cerrada', CANCELADA: 'Cancelada',
  CONVERTIDA: 'Convertida en orden', RECHAZADA: 'Rechazada',
  DIAS: 'días', SEMANAS: 'semanas', MESES: 'meses', ANIOS: 'años',
  ENTRADA: 'Entrada', SALIDA: 'Salida', DEVOLUCION: 'Devolución', AJUSTE: 'Ajuste',
};
export const etiqueta = (valor?: string | null) => (valor ? (ETIQUETAS[valor] ?? valor) : '—');
