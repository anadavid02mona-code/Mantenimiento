import { ESTADOS_SOLICITUD, convertirSolicitudEsquema, paginacionEsquema, rechazarSolicitudEsquema, solicitudEsquema } from '@mantenimiento/shared';
import { z } from 'zod';
import { crearModulo } from '../../nucleo/ruta';
import * as c from './solicitudes.controlador';

const m = crearModulo('Solicitudes de falla', '/api/solicitudes');
m.ruta('get', '', { resumen: 'Listar solicitudes (las propias, o todas para el administrador)', acceso: 'todos', consulta: paginacionEsquema.extend({ estado: z.enum(ESTADOS_SOLICITUD).optional() }) }, c.listar);
m.ruta('post', '', { resumen: 'Reportar una falla', acceso: 'todos', cuerpo: solicitudEsquema }, c.crear);
m.ruta('post', '/:id/convertir', { resumen: 'Convertir en orden', acceso: ['ADMINISTRADOR'], cuerpo: convertirSolicitudEsquema }, c.convertir);
m.ruta('post', '/:id/rechazar', { resumen: 'Rechazar con motivo', acceso: ['ADMINISTRADOR'], cuerpo: rechazarSolicitudEsquema }, c.rechazar);
export default m;
