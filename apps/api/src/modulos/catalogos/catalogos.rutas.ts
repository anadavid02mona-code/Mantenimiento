import { areaEsquema, sedeEsquema, tipoEquipoEsquema, type Rol } from '@mantenimiento/shared';
import { crearModulo } from '../../nucleo/ruta';
import * as c from './catalogos.controlador';

const m = crearModulo('Sedes, áreas y tipos', '/api');
const admin: Rol[] = ['ADMINISTRADOR'];

m.ruta('get', '/sedes', { resumen: 'Listar sedes', acceso: 'todos' }, c.listar('sede'));
m.ruta('post', '/sedes', { resumen: 'Crear sede', acceso: admin, cuerpo: sedeEsquema }, c.crear('sede'));
m.ruta('put', '/sedes/:id', { resumen: 'Actualizar sede', acceso: admin, cuerpo: sedeEsquema }, c.actualizar('sede'));
m.ruta('delete', '/sedes/:id', { resumen: 'Eliminar sede sin uso', acceso: admin }, c.eliminar('sede'));

m.ruta('get', '/areas', { resumen: 'Listar áreas', acceso: 'todos' }, c.listar('area'));
m.ruta('post', '/areas', { resumen: 'Crear área', acceso: admin, cuerpo: areaEsquema }, c.crear('area'));
m.ruta('put', '/areas/:id', { resumen: 'Actualizar área', acceso: admin, cuerpo: areaEsquema }, c.actualizar('area'));
m.ruta('delete', '/areas/:id', { resumen: 'Eliminar área sin uso', acceso: admin }, c.eliminar('area'));

m.ruta('get', '/tipos-equipo', { resumen: 'Listar tipos de equipo', acceso: 'todos' }, c.listar('tipo'));
m.ruta('post', '/tipos-equipo', { resumen: 'Crear tipo de equipo', acceso: admin, cuerpo: tipoEquipoEsquema }, c.crear('tipo'));
m.ruta('put', '/tipos-equipo/:id', { resumen: 'Actualizar tipo de equipo', acceso: admin, cuerpo: tipoEquipoEsquema }, c.actualizar('tipo'));
m.ruta('delete', '/tipos-equipo/:id', { resumen: 'Eliminar tipo sin uso', acceso: admin }, c.eliminar('tipo'));
export default m;
