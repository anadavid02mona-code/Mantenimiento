import type { deteccionEsquema, equipoEsquema } from '@mantenimiento/shared';
import type { z } from 'zod';
import type { Contexto } from '../../nucleo/ruta';
import type { Filtros } from './equipos.repositorio';
import * as servicio from './equipos.servicio';

type Datos = z.output<typeof equipoEsquema>;
export const listar = ({ usuario, consulta }: Contexto<unknown, Filtros>) => servicio.listar(usuario, consulta);
export const obtener = ({ usuario, id }: Contexto) => servicio.obtener(usuario, id());
export const porQr = ({ usuario, req }: Contexto) => servicio.obtenerPorQr(usuario, String(req.params.token));
export const porSerial = ({ consulta }: Contexto<unknown, { serial: string }>) => servicio.buscarPorSerial(consulta.serial);
export const qr = async ({ usuario, id, res }: Contexto) => { res.type('image/svg+xml').send(await servicio.qr(usuario, id())); };
export const crear = ({ usuario, cuerpo }: Contexto<Datos>) => servicio.crear(usuario, cuerpo);
export const actualizar = ({ usuario, cuerpo, id }: Contexto<Datos>) => servicio.actualizar(usuario, id(), cuerpo);
export const eliminar = ({ usuario, id }: Contexto) => servicio.eliminar(usuario, id());
export const hojaDeVida = ({ usuario, id }: Contexto) => servicio.hojaDeVida(usuario, id());
export const detectado = ({ usuario, cuerpo }: Contexto<z.output<typeof deteccionEsquema>>) => servicio.registrarDetectado(usuario, cuerpo);
export const agregarFoto = ({ usuario, id, req }: Contexto) => servicio.agregarFoto(usuario, id(), req.file);
export const quitarFoto = ({ usuario, id, req }: Contexto) => servicio.quitarFoto(usuario, id(), String(req.params.fotoId));
