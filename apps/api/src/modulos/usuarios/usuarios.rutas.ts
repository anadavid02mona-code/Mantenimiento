import { ROLES, paginacionEsquema, usuarioEsquema } from '@mantenimiento/shared';
import { z } from 'zod';
import { crearModulo } from '../../nucleo/ruta';
import * as c from './usuarios.controlador';

const m = crearModulo('Usuarios', '/api/usuarios');
const rol = z.enum(ROLES).optional();
m.ruta('get', '', { resumen: 'Listar usuarios', acceso: ['ADMINISTRADOR'], consulta: paginacionEsquema.extend({ rol }) }, c.listar);
m.ruta('get', '/opciones', { resumen: 'Usuarios activos para selectores', acceso: ['ADMINISTRADOR', 'TECNICO'], consulta: z.object({ rol }) }, c.opciones);
m.ruta('post', '', { resumen: 'Crear usuario', acceso: ['ADMINISTRADOR'], cuerpo: usuarioEsquema }, c.crear);
m.ruta('put', '/:id', { resumen: 'Actualizar usuario', acceso: ['ADMINISTRADOR'], cuerpo: usuarioEsquema }, c.actualizar);
m.ruta('post', '/:id/enlace-clave', { resumen: 'Generar enlace para definir la contraseña', acceso: ['ADMINISTRADOR'] }, c.enlace);
export default m;
