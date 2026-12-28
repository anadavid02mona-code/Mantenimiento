import type { programacionEditarEsquema, programacionEsquema } from '@mantenimiento/shared';
import type { z } from 'zod';
import type { Contexto } from '../../nucleo/ruta';
import * as servicio from './programaciones.servicio';

export const listar = ({ usuario, consulta }: Contexto<unknown, Parameters<typeof servicio.listar>[1]>) => servicio.listar(usuario, consulta);
export const crear = ({ usuario, cuerpo }: Contexto<z.output<typeof programacionEsquema>>) => servicio.crear(usuario, cuerpo);
export const actualizar = ({ usuario, cuerpo, id }: Contexto<z.output<typeof programacionEditarEsquema>>) => servicio.actualizar(usuario, id(), cuerpo);
export const generar = async () => ({ generadas: await servicio.generarPreventivos() });
