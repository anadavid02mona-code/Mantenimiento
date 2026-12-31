import { PERSONAL, ESTADOS_EQUIPO, deteccionEsquema, equipoEsquema, paginacionEsquema } from '@mantenimiento/shared';
import { z } from 'zod';
import { crearModulo } from '../../nucleo/ruta';
import { recibirArchivo } from '../archivos/archivos.servicio';
import * as c from './equipos.controlador';

const m = crearModulo('Equipos', '/api/equipos');
const idFiltro = z.coerce.number().int().positive().optional();
export const filtrosEquipo = { estado: z.enum(ESTADOS_EQUIPO).optional(), tipoId: idFiltro, sedeId: idFiltro, areaId: idFiltro };

m.ruta('get', '', { resumen: 'Listar equipos', acceso: 'todos', consulta: paginacionEsquema.extend(filtrosEquipo) }, c.listar);
m.ruta('get', '/por-serial', { resumen: 'Buscar un equipo por serial', acceso: PERSONAL, consulta: z.object({ serial: z.string().trim().min(1).max(80) }) }, c.porSerial);
m.ruta('get', '/qr/:token', { resumen: 'Buscar un equipo por su código QR', acceso: 'todos' }, c.porQr);
m.ruta('post', '/detectado', { resumen: 'Registrar o actualizar el computador detectado por el escritorio', acceso: PERSONAL, cuerpo: deteccionEsquema }, c.detectado);
m.ruta('post', '', { resumen: 'Crear equipo', acceso: PERSONAL, cuerpo: equipoEsquema }, c.crear);
m.ruta('get', '/:id', { resumen: 'Ver equipo', acceso: 'todos' }, c.obtener);
m.ruta('put', '/:id', { resumen: 'Actualizar equipo', acceso: PERSONAL, cuerpo: equipoEsquema }, c.actualizar);
m.ruta('delete', '/:id', { resumen: 'Eliminar equipo sin historial', acceso: ['ADMINISTRADOR'] }, c.eliminar);
m.ruta('get', '/:id/qr', { resumen: 'Código QR del equipo', acceso: 'todos', produce: 'image/svg+xml' }, c.qr);
m.ruta('get', '/:id/hoja-de-vida', { resumen: 'Hoja de vida con todas las intervenciones', acceso: PERSONAL }, c.hojaDeVida);
m.ruta('post', '/:id/fotos', { resumen: 'Agregar foto', acceso: PERSONAL, antes: [recibirArchivo], recibeArchivo: true }, c.agregarFoto);
m.ruta('delete', '/:id/fotos/:fotoId', { resumen: 'Quitar foto', acceso: PERSONAL }, c.quitarFoto);
export default m;
