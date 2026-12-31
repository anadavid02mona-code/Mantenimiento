import { GESTION, PERSONAL, paginacionEsquema, programacionEditarEsquema, programacionEsquema, rangoEsquema } from '@mantenimiento/shared';
import { z } from 'zod';
import { crearModulo } from '../../nucleo/ruta';
import * as c from './programaciones.controlador';

const m = crearModulo('Programación preventiva', '/api/programaciones');
const consulta = paginacionEsquema.extend({ ...rangoEsquema.pick({ desde: true, hasta: true }).shape, activas: z.enum(['true', 'false']).transform((v) => v === 'true').optional() });
m.ruta('get', '', { resumen: 'Listar programaciones (también para el calendario)', acceso: PERSONAL, consulta }, c.listar);
m.ruta('post', '', { resumen: 'Programar un equipo, un área o una sede', acceso: GESTION, cuerpo: programacionEsquema }, c.crear);
m.ruta('post', '/generar', { resumen: 'Generar ahora las órdenes pendientes', acceso: GESTION }, c.generar);
m.ruta('put', '/:id', { resumen: 'Actualizar o desactivar', acceso: GESTION, cuerpo: programacionEditarEsquema }, c.actualizar);
export default m;
