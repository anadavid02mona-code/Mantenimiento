import type {
  actividadEsquema, asignarEsquema, estadoOrdenEsquema, firmaEsquema, ordenEditarEsquema, ordenEsquema, respuestasChecklistEsquema, trabajoOrdenEsquema, usoRepuestoEsquema,
} from '@mantenimiento/shared';
import type { z } from 'zod';
import type { Contexto } from '../../nucleo/ruta';
import * as servicio from './ordenes.servicio';

export const listar = ({ usuario, consulta }: Contexto<unknown, Parameters<typeof servicio.listar>[1]>) => servicio.listar(usuario, consulta);
export const paraTrabajar = ({ usuario }: Contexto) => servicio.paraTrabajar(usuario);
export const obtener = ({ usuario, id }: Contexto) => servicio.obtener(usuario, id());
export const crear = ({ usuario, cuerpo }: Contexto<z.output<typeof ordenEsquema>>) => servicio.crear(usuario, cuerpo);
export const editar = ({ usuario, id, cuerpo }: Contexto<z.output<typeof ordenEditarEsquema>>) => servicio.editar(usuario, id(), cuerpo);
export const asignar = ({ usuario, id, cuerpo }: Contexto<z.output<typeof asignarEsquema>>) => servicio.asignar(usuario, id(), cuerpo.tecnicoId);
export const cambiarEstado = ({ usuario, id, cuerpo }: Contexto<z.output<typeof estadoOrdenEsquema>>) => servicio.cambiarEstado(usuario, id(), cuerpo.estado, cuerpo.comentario);
export const guardarTrabajo = ({ usuario, id, cuerpo }: Contexto<z.output<typeof trabajoOrdenEsquema>>) => servicio.guardarTrabajo(usuario, id(), cuerpo);
export const agregarActividad = ({ usuario, id, cuerpo }: Contexto<z.output<typeof actividadEsquema>>) => servicio.agregarActividad(usuario, id(), cuerpo);
export const quitarActividad = ({ usuario, id }: Contexto) => servicio.quitarActividad(usuario, id(), id('actividadId'));
export const responder = ({ usuario, id, cuerpo }: Contexto<z.output<typeof respuestasChecklistEsquema>>) => servicio.responderChecklist(usuario, id(), cuerpo);
export const usarRepuesto = ({ usuario, id, cuerpo }: Contexto<z.output<typeof usoRepuestoEsquema>>) => servicio.usarRepuesto(usuario, id(), cuerpo);
export const devolverRepuesto = ({ usuario, id, cuerpo }: Contexto<z.output<typeof usoRepuestoEsquema>>) => servicio.devolverRepuesto(usuario, id(), cuerpo);
export const agregarEvidencia = ({ usuario, id, req }: Contexto) => servicio.agregarEvidencia(usuario, id(), req.file);
export const quitarEvidencia = ({ usuario, id, req }: Contexto) => servicio.quitarEvidencia(usuario, id(), String(req.params.archivoId));
export const firmar = ({ usuario, id, cuerpo }: Contexto<z.output<typeof firmaEsquema>>) => servicio.firmar(usuario, id(), cuerpo);
