import {
  ESTADOS_ORDEN, GESTION, PERSONAL, PRIORIDADES, TIPOS_ORDEN, actividadEsquema, asignarEsquema, estadoOrdenEsquema, firmaEsquema, ordenEditarEsquema, ordenEsquema,
  paginacionEsquema, rangoEsquema, respuestasChecklistEsquema, trabajoOrdenEsquema, usoRepuestoEsquema,
} from '@mantenimiento/shared';
import { z } from 'zod';
import { crearModulo } from '../../nucleo/ruta';
import { recibirArchivo } from '../archivos/archivos.servicio';
import * as c from './ordenes.controlador';

const m = crearModulo('Órdenes', '/api/ordenes');
const si = z.enum(['true', 'false']).transform((v) => v === 'true').optional();
export const filtrosOrden = rangoEsquema.extend({
  estado: z.enum(ESTADOS_ORDEN).optional(), tipo: z.enum(TIPOS_ORDEN).optional(), prioridad: z.enum(PRIORIDADES).optional(),
  equipoId: z.coerce.number().int().positive().optional(), abiertas: si, vencidas: si,
});

m.ruta('get', '', { resumen: 'Listar órdenes visibles para el usuario', acceso: 'todos', consulta: paginacionEsquema.extend(filtrosOrden.shape) }, c.listar);
m.ruta('get', '/para-trabajar', { resumen: 'Órdenes abiertas completas del técnico (uso sin conexión)', acceso: ['TECNICO'] }, c.paraTrabajar);
m.ruta('post', '', { resumen: 'Crear orden', acceso: GESTION, cuerpo: ordenEsquema }, c.crear);
m.ruta('get', '/:id', { resumen: 'Ver orden', acceso: 'todos' }, c.obtener);
m.ruta('put', '/:id', { resumen: 'Editar datos generales', acceso: GESTION, cuerpo: ordenEditarEsquema }, c.editar);
m.ruta('post', '/:id/asignar', { resumen: 'Asignar o reasignar técnico', acceso: GESTION, cuerpo: asignarEsquema }, c.asignar);
m.ruta('post', '/:id/estado', { resumen: 'Cambiar estado', acceso: PERSONAL, cuerpo: estadoOrdenEsquema }, c.cambiarEstado);
m.ruta('put', '/:id/trabajo', { resumen: 'Guardar diagnóstico y costo', acceso: PERSONAL, cuerpo: trabajoOrdenEsquema }, c.guardarTrabajo);
m.ruta('post', '/:id/actividades', { resumen: 'Agregar actividad', acceso: PERSONAL, cuerpo: actividadEsquema }, c.agregarActividad);
m.ruta('delete', '/:id/actividades/:actividadId', { resumen: 'Quitar actividad', acceso: PERSONAL }, c.quitarActividad);
m.ruta('put', '/:id/checklist', { resumen: 'Responder la lista de chequeo', acceso: PERSONAL, cuerpo: respuestasChecklistEsquema }, c.responder);
m.ruta('post', '/:id/repuestos', { resumen: 'Usar repuesto (descuenta existencias)', acceso: PERSONAL, cuerpo: usoRepuestoEsquema }, c.usarRepuesto);
m.ruta('post', '/:id/repuestos/devolver', { resumen: 'Devolver repuesto no usado', acceso: PERSONAL, cuerpo: usoRepuestoEsquema }, c.devolverRepuesto);
m.ruta('post', '/:id/evidencias', { resumen: 'Agregar foto de evidencia', acceso: PERSONAL, antes: [recibirArchivo], recibeArchivo: true }, c.agregarEvidencia);
m.ruta('delete', '/:id/evidencias/:archivoId', { resumen: 'Quitar evidencia', acceso: PERSONAL }, c.quitarEvidencia);
m.ruta('post', '/:id/firma', { resumen: 'Guardar la firma de recibido', acceso: PERSONAL, cuerpo: firmaEsquema }, c.firmar);
export default m;
