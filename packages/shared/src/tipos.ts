import type { EstadoEquipo, EstadoSolicitud, Prioridad, Rol, TipoMovimiento, TipoOrden, UnidadFrecuencia } from './catalogos';
import type { EstadoOrden } from './ordenes';

/** Forma de las respuestas de la API (ya en JSON: las fechas llegan como texto ISO). */
export interface Pagina<T> { datos: T[]; total: number; pagina: number; porPagina: number }
export interface Opcion { id: number; nombre: string }
export interface UsuarioActual { id: number; nombre: string; correo: string; rol: Rol; telefono: string | null }
export interface Usuario extends UsuarioActual { activo: boolean; areaId: number | null; area: { nombre: string; sede: { nombre: string } } | null }

export interface Sede extends Opcion { ciudad: string; direccion: string | null; activo: boolean; _count: { areas: number } }
export interface Area extends Opcion { sedeId: number; activo: boolean; sede: { nombre: string }; _count: { equipos: number } }
export interface TipoEquipo extends Opcion { _count: { equipos: number } }

export interface Archivo { id: string; nombre: string }
export interface Equipo {
  id: number; codigo: string; serial: string; marca: string; modelo: string; cpu: string | null; ramGb: number | null; discoGb: number | null; sistemaOperativo: string | null;
  estado: EstadoEquipo; tipoId: number; areaId: number; responsableId: number | null; fechaCompra: string | null; garantiaHasta: string | null; observaciones: string | null; qrToken: string;
  tipo: Opcion; area: Opcion & { sede: Opcion }; responsable: Opcion | null; fotos?: Archivo[];
}
export interface HojaDeVida {
  equipo: Equipo; resumen: { total: number; correctivos: number; preventivos: number; costoTotal: number };
  ordenes: {
    id: number; numero: string; tipo: TipoOrden; estado: EstadoOrden; titulo: string; diagnostico: string | null; tecnico: string | null; creadaEn: string; finalizadaEn: string | null;
    actividades: { descripcion: string; minutos: number }[]; repuestos: { nombre: string; cantidad: number }[]; costo: number;
  }[];
}

export interface OrdenResumen {
  id: number; numero: string; tipo: TipoOrden; prioridad: Prioridad; estado: EstadoOrden; titulo: string; fechaLimite: string | null; creadaEn: string; vencida: boolean;
  tecnico: Opcion | null; equipo: { id: number; codigo: string; marca: string; modelo: string; area: { nombre: string; sede: { nombre: string } } };
}
export interface ItemRespondido { itemId: number; texto: string; obligatorio: boolean; cumple: boolean | null; observacion: string | null }
export interface OrdenDetalle extends Omit<OrdenResumen, 'equipo'> {
  descripcion: string; diagnostico: string | null; costoManoObra: number; costoRepuestos: number; costoTotal: number; recibidoPor: string | null;
  iniciadaEn: string | null; finalizadaEn: string | null; cerradaEn: string | null;
  equipo: Equipo & { tipo: { nombre: string }; area: { nombre: string; sede: { nombre: string } } };
  creadaPor: { nombre: string } | null; solicitud: { id: number; descripcion: string; reportadaPor: { nombre: string } } | null; programacion: Opcion | null;
  historial: { id: number; desde: EstadoOrden | null; hacia: EstadoOrden; comentario: string | null; creadoEn: string; usuario: { nombre: string } | null }[];
  actividades: { id: number; descripcion: string; minutos: number; creadoEn: string; usuario: { nombre: string } }[];
  checklist: { nombre: string; items: ItemRespondido[] } | null;
  repuestos: { repuestoId: number; codigo: string; nombre: string; unidad: string; cantidad: number; costo: number }[];
  evidencias: (Archivo & { creadoEn: string })[]; firma: Archivo | null;
  permisos: { estados: EstadoOrden[]; editarTrabajo: boolean; firmar: boolean; asignar: boolean };
}

export interface Solicitud {
  id: number; titulo: string; descripcion: string; estado: EstadoSolicitud; motivoRechazo: string | null; creadaEn: string;
  equipo: { id: number; codigo: string; marca: string; modelo: string }; reportadaPor: { nombre: string }; orden: { id: number; estado: EstadoOrden } | null;
}
export interface Plantilla extends Opcion { tipoEquipoId: number; activo: boolean; tipoEquipo: { nombre: string }; items: { id: number; texto: string; obligatorio: boolean }[] }
export interface Programacion extends Opcion {
  descripcion: string; frecuenciaValor: number; frecuenciaUnidad: UnidadFrecuencia; anticipacionDias: number; proximaFecha: string; activa: boolean; tecnicoId: number | null; plantillaId: number | null;
  equipo: { id: number; codigo: string; marca: string; modelo: string; area: { nombre: string; sede: { nombre: string } } }; tecnico: Opcion | null; plantilla: Opcion | null;
}
export interface Repuesto extends Opcion { codigo: string; unidad: string; existencias: number; stockMinimo: number; costoUnitario: string; activo: boolean }
export interface Movimiento { id: number; tipo: TipoMovimiento; cantidad: number; saldo: number; motivo: string; ordenId: number | null; creadoEn: string; usuario: { nombre: string } | null }
export interface Notificacion { id: number; tipo: string; titulo: string; mensaje: string; ordenId: number | null; leidaEn: string | null; creadaEn: string }
export interface RegistroAuditoria { id: number; accion: string; entidad: string; entidadId: string | number | null; detalle: unknown; creadaEn: string; usuario: { nombre: string } | null }

export interface TableroUsuario {
  rol: 'USUARIO'; equipos: number; enMantenimiento: number; solicitudes: { estado: EstadoSolicitud; total: number }[];
  recientes: { id: number; titulo: string; estado: EstadoSolicitud; creadaEn: string; equipo: { codigo: string }; orden: { id: number; estado: EstadoOrden } | null }[];
}
export interface TableroPersonal {
  rol: 'ADMINISTRADOR' | 'SUPERVISOR' | 'TECNICO'; periodo: { desde: string; hasta: string }; abiertas: number; vencidas: number;
  cumplimientoPreventivo: number | null; preventivos: { programados: number; cumplidos: number }; horasReparacion: number | null;
  porEstado: { estado: EstadoOrden; total: number }[]; porMes: { mes: string; preventivo: number; correctivo: number }[];
  masFallas: { id: number; codigo: string; equipo: string; fallas: number }[];
  proximos: { id: number; nombre: string; proximaFecha: string; equipo: { id: number; codigo: string }; tecnico: { nombre: string } | null }[];
  vencidasLista: { id: number; numero: string; titulo: string; fechaLimite: string; equipo: { codigo: string } }[];
  // Solo administrador y supervisor
  equipos?: { total: number; operativos: number; enMantenimiento: number }; costo?: number;
  cargaPorTecnico?: { id: number; tecnico: string; abiertas: number; terminadas: number }[];
  stockBajo?: { id: number; nombre: string; existencias: number; stockMinimo: number }[]; solicitudesPendientes?: number;
}
export type Tablero = TableroUsuario | TableroPersonal;
