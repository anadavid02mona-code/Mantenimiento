import { rangoEsquema, type Rol } from '@mantenimiento/shared';
import { z } from 'zod';
import { crearModulo } from '../../nucleo/ruta';
import { filtrosEquipo } from '../equipos/equipos.rutas';
import { filtrosOrden } from '../ordenes/ordenes.rutas';
import * as c from './reportes.controlador';

const m = crearModulo('Tablero y reportes', '/api');
const personal: Rol[] = ['ADMINISTRADOR', 'TECNICO'];
const formato = z.enum(['pdf', 'xlsx']).default('pdf');
const buscar = z.string().trim().max(100).optional();
const produce = 'application/pdf';
m.ruta('get', '/tablero', { resumen: 'Indicadores, gráficas y listas según el rol', acceso: 'todos', consulta: rangoEsquema }, c.tablero);
m.ruta('get', '/reportes/ordenes', { resumen: 'Reporte de órdenes en PDF o Excel', acceso: personal, consulta: filtrosOrden.extend({ formato, buscar }), produce }, c.ordenes);
m.ruta('get', '/reportes/equipos', { resumen: 'Inventario de equipos en PDF o Excel', acceso: personal, consulta: z.object({ ...filtrosEquipo, formato, buscar }), produce }, c.equipos);
m.ruta('get', '/reportes/repuestos', { resumen: 'Existencias en PDF o Excel', acceso: ['ADMINISTRADOR'], consulta: z.object({ formato }), produce }, c.repuestos);
m.ruta('get', '/reportes/ordenes/:id', { resumen: 'Informe PDF de una orden', acceso: 'todos', produce }, c.informe);
export default m;
