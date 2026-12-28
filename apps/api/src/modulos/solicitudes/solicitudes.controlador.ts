import type { convertirSolicitudEsquema, rechazarSolicitudEsquema, solicitudEsquema } from '@mantenimiento/shared';
import type { z } from 'zod';
import type { Contexto } from '../../nucleo/ruta';
import * as servicio from './solicitudes.servicio';

export const listar = ({ usuario, consulta }: Contexto<unknown, Parameters<typeof servicio.listar>[1]>) => servicio.listar(usuario, consulta);
export const crear = ({ usuario, cuerpo }: Contexto<z.output<typeof solicitudEsquema>>) => servicio.crear(usuario, cuerpo);
export const convertir = ({ usuario, cuerpo, id }: Contexto<z.output<typeof convertirSolicitudEsquema>>) => servicio.convertir(usuario, id(), cuerpo);
export const rechazar = ({ usuario, cuerpo, id }: Contexto<z.output<typeof rechazarSolicitudEsquema>>) => servicio.rechazar(usuario, id(), cuerpo.motivo);
