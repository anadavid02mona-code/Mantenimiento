import type { Contexto } from '../../nucleo/ruta';
import * as servicio from './catalogos.servicio';

export const listar = (e: servicio.Entidad) => () => ({ sede: servicio.sedes, area: servicio.areas, tipo: servicio.tipos })[e]();
export const crear = <E extends servicio.Entidad>(e: E) => ({ usuario, cuerpo }: Contexto<Parameters<typeof servicio.crear<E>>[2]>) => servicio.crear(usuario, e, cuerpo);
export const actualizar = <E extends servicio.Entidad>(e: E) => ({ usuario, cuerpo, id }: Contexto<Parameters<typeof servicio.crear<E>>[2]>) => servicio.actualizar(usuario, e, id(), cuerpo);
export const eliminar = (e: servicio.Entidad) => ({ usuario, id }: Contexto) => servicio.eliminar(usuario, e, id());
