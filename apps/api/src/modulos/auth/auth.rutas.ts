import { cambiarClaveEsquema, loginEsquema, perfilEsquema, recuperarEsquema, restablecerEsquema } from '@mantenimiento/shared';
import { rateLimit } from 'express-rate-limit';
import { config } from '../../config';
import { crearModulo } from '../../nucleo/ruta';
import * as c from './auth.controlador';

const limite = (limit: number) => rateLimit({
  windowMs: 15 * 60_000, limit, standardHeaders: true, legacyHeaders: false, skip: () => config.NODE_ENV === 'test' && !process.env.PROBAR_LIMITE,
  message: { codigo: 'DEMASIADOS_INTENTOS', mensaje: 'Demasiados intentos. Espere unos minutos.' },
});

const m = crearModulo('Autenticación', '/api/auth');
m.ruta('post', '/login', { resumen: 'Iniciar sesión', acceso: 'publica', cuerpo: loginEsquema, antes: [limite(20)] }, c.login);
m.ruta('post', '/renovar', { resumen: 'Obtener un acceso nuevo', acceso: 'publica', antes: [limite(300)] }, c.renovar);
m.ruta('post', '/salir', { resumen: 'Cerrar sesión', acceso: 'publica' }, c.salir);
m.ruta('post', '/recuperar', { resumen: 'Solicitar enlace de recuperación', acceso: 'publica', cuerpo: recuperarEsquema, antes: [limite(5)] }, c.recuperar);
m.ruta('post', '/restablecer', { resumen: 'Definir una contraseña nueva con el enlace', acceso: 'publica', cuerpo: restablecerEsquema, antes: [limite(10)] }, c.restablecer);
m.ruta('get', '/perfil', { resumen: 'Ver mi perfil', acceso: 'todos' }, c.perfil);
m.ruta('put', '/perfil', { resumen: 'Editar mi perfil', acceso: 'todos', cuerpo: perfilEsquema }, c.editarPerfil);
m.ruta('put', '/clave', { resumen: 'Cambiar mi contraseña', acceso: 'todos', cuerpo: cambiarClaveEsquema, antes: [limite(10)] }, c.cambiarClave);
export default m;
