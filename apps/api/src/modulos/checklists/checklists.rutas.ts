import { plantillaEsquema } from '@mantenimiento/shared';
import { crearModulo } from '../../nucleo/ruta';
import * as c from './checklists.controlador';

const m = crearModulo('Listas de chequeo', '/api/checklists');
m.ruta('get', '', { resumen: 'Listar plantillas con sus puntos', acceso: ['ADMINISTRADOR', 'TECNICO'] }, c.listar);
m.ruta('post', '', { resumen: 'Crear plantilla', acceso: ['ADMINISTRADOR'], cuerpo: plantillaEsquema }, c.crear);
m.ruta('put', '/:id', { resumen: 'Actualizar plantilla', acceso: ['ADMINISTRADOR'], cuerpo: plantillaEsquema }, c.actualizar);
export default m;
