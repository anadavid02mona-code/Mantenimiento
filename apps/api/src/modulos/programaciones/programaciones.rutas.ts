import { paginacionEsquema, programacionEditarEsquema, programacionEsquema, rangoEsquema } from '@mantenimiento/shared';
import { z } from 'zod';
import { crearModulo } from '../../nucleo/ruta';
import * as c from './programaciones.controlador';

const m = crearModulo('Programación preventiva', '/api/programaciones');
const consulta = paginacionEsquema.extend({ ...rangoEsquema.pick({ desde: true, hasta: true }).shape, activas: z.enum(['true', 'false']).transform((v) => v === 'true').optional() });
m.ruta('get', '', { resumen: 'Listar programaciones (también para el calendario)', acceso: ['ADMINISTRADOR', 'TECNICO'], consulta }, c.listar);
m.ruta('post', '', { resumen: 'Programar un equipo, un área o una sede', acceso: ['ADMINISTRADOR'], cuerpo: programacionEsquema }, c.crear);
m.ruta('post', '/generar', { resumen: 'Generar ahora las órdenes pendientes', acceso: ['ADMINISTRADOR'] }, c.generar);
m.ruta('put', '/:id', { resumen: 'Actualizar o desactivar', acceso: ['ADMINISTRADOR'], cuerpo: programacionEditarEsquema }, c.actualizar);
export default m;
