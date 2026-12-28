import type { plantillaEsquema } from '@mantenimiento/shared';
import type { z } from 'zod';
import type { Contexto } from '../../nucleo/ruta';
import * as servicio from './checklists.servicio';

type Datos = z.output<typeof plantillaEsquema>;
export const listar = () => servicio.listar();
export const crear = ({ usuario, cuerpo }: Contexto<Datos>) => servicio.crear(usuario, cuerpo);
export const actualizar = ({ usuario, cuerpo, id }: Contexto<Datos>) => servicio.actualizar(usuario, id(), cuerpo);
