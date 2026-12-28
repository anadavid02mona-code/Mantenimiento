import type { Contexto } from '../../nucleo/ruta';
import * as servicio from './notificaciones.servicio';

export const listar = ({ usuario }: Contexto) => servicio.listar(usuario.id);
export const leer = async ({ usuario, id }: Contexto) => { await servicio.marcarLeidas(usuario.id, id()); };
export const leerTodas = async ({ usuario }: Contexto) => { await servicio.marcarLeidas(usuario.id); };
