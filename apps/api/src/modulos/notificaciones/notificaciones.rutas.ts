import { crearModulo } from '../../nucleo/ruta';
import * as c from './notificaciones.controlador';

const m = crearModulo('Notificaciones', '/api/notificaciones');
m.ruta('get', '', { resumen: 'Mis notificaciones', acceso: 'todos' }, c.listar);
m.ruta('post', '/leidas', { resumen: 'Marcar todas como leídas', acceso: 'todos' }, c.leerTodas);
m.ruta('post', '/:id/leida', { resumen: 'Marcar una como leída', acceso: 'todos' }, c.leer);
export default m;
