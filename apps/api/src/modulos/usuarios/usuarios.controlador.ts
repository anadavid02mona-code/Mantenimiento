import type { Rol, usuarioEsquema } from '@mantenimiento/shared';
import type { z } from 'zod';
import type { Contexto } from '../../nucleo/ruta';
import * as servicio from './usuarios.servicio';

type Datos = z.output<typeof usuarioEsquema>;
export const listar = ({ consulta }: Contexto<unknown, { pagina: number; porPagina: number; buscar?: string; rol?: Rol }>) => servicio.listar(consulta);
export const opciones = ({ consulta }: Contexto<unknown, { rol?: Rol }>) => servicio.opciones(consulta.rol);
export const crear = ({ usuario, cuerpo }: Contexto<Datos>) => servicio.crear(usuario, cuerpo);
export const actualizar = ({ usuario, cuerpo, id }: Contexto<Datos>) => servicio.actualizar(usuario, id(), cuerpo);
export const enlace = ({ usuario, id }: Contexto) => servicio.enlaceDeAcceso(usuario, id());
