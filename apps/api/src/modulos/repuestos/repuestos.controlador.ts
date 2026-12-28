import type { movimientoEsquema, repuestoEsquema } from '@mantenimiento/shared';
import type { z } from 'zod';
import type { Contexto } from '../../nucleo/ruta';
import * as servicio from './repuestos.servicio';

type Datos = z.output<typeof repuestoEsquema>;
export const listar = ({ consulta }: Contexto<unknown, Parameters<typeof servicio.listar>[0]>) => servicio.listar(consulta);
export const crear = ({ usuario, cuerpo }: Contexto<Datos>) => servicio.crear(usuario, cuerpo);
export const actualizar = ({ usuario, cuerpo, id }: Contexto<Datos>) => servicio.actualizar(usuario, id(), cuerpo);
export const movimientos = ({ id }: Contexto) => servicio.movimientos(id());
export const mover = ({ usuario, cuerpo, id }: Contexto<z.output<typeof movimientoEsquema>>) => servicio.registrarMovimiento(usuario, id(), cuerpo);
