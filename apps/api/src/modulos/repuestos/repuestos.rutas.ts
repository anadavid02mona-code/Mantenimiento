import { movimientoEsquema, paginacionEsquema, repuestoEsquema } from '@mantenimiento/shared';
import { z } from 'zod';
import { crearModulo } from '../../nucleo/ruta';
import * as c from './repuestos.controlador';

const m = crearModulo('Repuestos', '/api/repuestos');
const si = z.enum(['true', 'false']).transform((v) => v === 'true').optional();
m.ruta('get', '', { resumen: 'Listar repuestos', acceso: ['ADMINISTRADOR', 'TECNICO'], consulta: paginacionEsquema.extend({ bajos: si, activos: si }) }, c.listar);
m.ruta('post', '', { resumen: 'Crear repuesto', acceso: ['ADMINISTRADOR'], cuerpo: repuestoEsquema }, c.crear);
m.ruta('put', '/:id', { resumen: 'Actualizar repuesto', acceso: ['ADMINISTRADOR'], cuerpo: repuestoEsquema }, c.actualizar);
m.ruta('get', '/:id/movimientos', { resumen: 'Últimos movimientos', acceso: ['ADMINISTRADOR'] }, c.movimientos);
m.ruta('post', '/:id/movimientos', { resumen: 'Registrar entrada, salida o ajuste', acceso: ['ADMINISTRADOR'], cuerpo: movimientoEsquema }, c.mover);
export default m;
