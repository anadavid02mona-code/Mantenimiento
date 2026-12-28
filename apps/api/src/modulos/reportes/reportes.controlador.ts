import type { Response } from 'express';
import type { Contexto } from '../../nucleo/ruta';
import * as servicio from './reportes.servicio';
import { tablero as datosTablero, type Consulta } from './tablero.servicio';

function enviar(res: Response, d: { nombre: string; contenido: Buffer }) {
  res.set('Content-Type', d.nombre.endsWith('.pdf') ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.attachment(d.nombre).send(d.contenido);
}
type F = { formato: servicio.Formato };
export const tablero = ({ usuario, consulta }: Contexto<unknown, Consulta>) => datosTablero(usuario, consulta);
export const ordenes = async ({ usuario, consulta, res }: Contexto<unknown, F & Parameters<typeof servicio.ordenes>[2]>) => enviar(res, await servicio.ordenes(usuario, consulta.formato, consulta));
export const equipos = async ({ usuario, consulta, res }: Contexto<unknown, F & Parameters<typeof servicio.equipos>[2]>) => enviar(res, await servicio.equipos(usuario, consulta.formato, consulta));
export const repuestos = async ({ consulta, res }: Contexto<unknown, F>) => enviar(res, await servicio.repuestos(consulta.formato));
export const informe = async ({ usuario, id, res }: Contexto) => enviar(res, await servicio.informeOrden(usuario, id()));
