import { ESTADOS_EN_TRABAJO, transicionesPermitidas, type EstadoOrden, type OrdenDetalle } from '@mantenimiento/shared';

/** Cada cambio del técnico se guarda como una operación y se envía cuando hay conexión. */
interface Datos {
  estado: { estado: EstadoOrden; comentario?: string };
  trabajo: { diagnostico: string; costoManoObra: number };
  actividad: { descripcion: string; minutos: number };
  quitarActividad: { actividadId: number };
  checklist: { respuestas: { itemId: number; cumple: boolean | null; observacion: string | null }[] };
  repuesto: { repuestoId: number; cantidad: number; nombre: string; codigo: string; unidad: string; costoUnitario: number };
  evidencia: { uri: string };
  firma: { recibidoPor: string; imagen: string };
}
export type Tipo = keyof Datos;
export type Operacion<T extends Tipo = Tipo> = { [K in T]: { id: string; ordenId: number; tipo: K; datos: Datos[K]; creadaEn: string; error?: string } }[T];
export type Nueva = { [K in Tipo]: { ordenId: number; tipo: K; datos: Datos[K] } }[Tipo];

export const NOMBRE: Record<Tipo, string> = {
  estado: 'Cambio de estado', trabajo: 'Diagnóstico', actividad: 'Actividad', quitarActividad: 'Quitar actividad', checklist: 'Lista de chequeo', repuesto: 'Repuesto usado', evidencia: 'Foto de evidencia', firma: 'Firma de recibido',
};

/** Traduce la operación a la petición de la API. La evidencia se arma aparte porque lleva un archivo. */
export function peticion(op: Operacion): { metodo: 'POST' | 'PUT' | 'DELETE'; ruta: string; cuerpo?: unknown } {
  const base = `/api/ordenes/${op.ordenId}`;
  switch (op.tipo) {
    case 'estado': return { metodo: 'POST', ruta: `${base}/estado`, cuerpo: op.datos };
    case 'trabajo': return { metodo: 'PUT', ruta: `${base}/trabajo`, cuerpo: op.datos };
    case 'actividad': return { metodo: 'POST', ruta: `${base}/actividades`, cuerpo: op.datos };
    case 'quitarActividad': return { metodo: 'DELETE', ruta: `${base}/actividades/${op.datos.actividadId}` };
    case 'checklist': return { metodo: 'PUT', ruta: `${base}/checklist`, cuerpo: op.datos };
    case 'repuesto': return { metodo: 'POST', ruta: `${base}/repuestos`, cuerpo: { repuestoId: op.datos.repuestoId, cantidad: op.datos.cantidad } };
    case 'evidencia': return { metodo: 'POST', ruta: `${base}/evidencias` };
    case 'firma': return { metodo: 'POST', ruta: `${base}/firma`, cuerpo: op.datos };
  }
}

export interface OrdenLocal extends OrdenDetalle { pendientes: number; conError: boolean; fotosLocales: { id: string; uri: string }[]; firmaLocal: string | null }

/** Muestra la orden como quedará: lo último recibido de la API más los cambios que faltan por enviar. */
export function conPendientes(orden: OrdenDetalle, cola: readonly Operacion[]): OrdenLocal {
  const ops = cola.filter((o) => o.ordenId === orden.id);
  const r: OrdenLocal = { ...orden, pendientes: ops.length, conError: ops.some((o) => o.error), fotosLocales: [], firmaLocal: null };
  ops.forEach((op, i) => {
    const idLocal = -(i + 1); // negativo: todavía no existe en la API
    switch (op.tipo) {
      case 'estado':
        r.historial = [...r.historial, { id: idLocal, desde: r.estado, hacia: op.datos.estado, comentario: op.datos.comentario ?? null, creadoEn: op.creadaEn, usuario: orden.tecnico }];
        r.estado = op.datos.estado;
        break;
      case 'trabajo': Object.assign(r, op.datos); break;
      case 'actividad': r.actividades = [...r.actividades, { id: idLocal, ...op.datos, creadoEn: op.creadaEn, usuario: { nombre: orden.tecnico?.nombre ?? '' } }]; break;
      case 'quitarActividad': r.actividades = r.actividades.filter((a) => a.id !== op.datos.actividadId); break;
      case 'checklist':
        if (r.checklist) r.checklist = { ...r.checklist, items: r.checklist.items.map((x) => { const n = op.datos.respuestas.find((y) => y.itemId === x.itemId); return n ? { ...x, cumple: n.cumple, observacion: n.observacion } : x; }) };
        break;
      case 'repuesto': {
        const { cantidad, costoUnitario, ...datos } = op.datos;
        const previo = r.repuestos.find((x) => x.repuestoId === datos.repuestoId);
        const costo = cantidad * costoUnitario;
        r.repuestos = previo ? r.repuestos.map((x) => (x === previo ? { ...x, cantidad: x.cantidad + cantidad, costo: x.costo + costo } : x)) : [...r.repuestos, { ...datos, cantidad, costo }];
        break;
      }
      case 'evidencia': r.fotosLocales.push({ id: op.id, uri: op.datos.uri }); break;
      case 'firma': r.recibidoPor = op.datos.recibidoPor; r.firmaLocal = op.datos.imagen; break;
    }
  });
  r.permisos = { ...r.permisos, estados: transicionesPermitidas(r.estado, 'TECNICO'), editarTrabajo: ESTADOS_EN_TRABAJO.includes(r.estado), firmar: ESTADOS_EN_TRABAJO.includes(r.estado) };
  return r;
}

/** Si una actividad que aún no se ha enviado se quita, basta con sacarla de la cola. */
export const operacionDeActividadLocal = (cola: readonly Operacion[], ordenId: number, idLocal: number) => cola.filter((o) => o.ordenId === ordenId)[-idLocal - 1];
