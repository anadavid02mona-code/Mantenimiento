import { ESTADOS_ABIERTOS, deISO, numeroOrden, type deteccionEsquema, type equipoEsquema } from '@mantenimiento/shared';
import { rm } from 'node:fs/promises';
import QRCode from 'qrcode';
import { z } from 'zod';
import { auditar } from '../../nucleo/auditar';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { conflicto, invalido, noEncontrado } from '../../nucleo/errores';
import { prisma, type Db } from '../../nucleo/prisma';
import { eliminarImagen, guardarImagen, rutaEnDisco } from '../archivos/archivos.servicio';
import * as repo from './equipos.repositorio';

type Datos = z.output<typeof equipoEsquema>;
const conFechas = (d: Datos) => ({ ...d, fechaCompra: d.fechaCompra && deISO(d.fechaCompra), garantiaHasta: d.garantiaHasta && deISO(d.garantiaHasta) });

export { listar } from './equipos.repositorio';

export async function obtener(u: UsuarioSesion, id: number) {
  const e = await repo.buscarUno(u, { id });
  if (!e) throw noEncontrado('Equipo');
  return e;
}
/** El QR lleva un identificador al azar: no revela datos si lo lee alguien sin sesión. */
export async function obtenerPorQr(u: UsuarioSesion, token: string) {
  const e = z.uuid().safeParse(token).success ? await repo.buscarUno(u, { qrToken: token }) : null;
  if (!e) throw noEncontrado('Equipo');
  return e;
}
export async function qr(u: UsuarioSesion, id: number) {
  const e = await obtener(u, id);
  return QRCode.toString(`mantenimiento:${e.qrToken}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
}

export async function crear(u: UsuarioSesion, datos: Datos) {
  const e = await repo.crear(conFechas(datos));
  await auditar(u.id, 'CREAR', 'equipo', e.id, { codigo: e.codigo });
  return e;
}

/** Un equipo dado de baja no puede tener órdenes abiertas y deja de generar preventivos. */
async function validarBaja(id: number, db: Db) {
  const abiertas = await db.orden.count({ where: { equipoId: id, estado: { in: [...ESTADOS_ABIERTOS] } } });
  if (abiertas) throw conflicto(`El equipo tiene ${abiertas} órdenes abiertas. Ciérrelas o cancélelas antes de darlo de baja.`);
  await db.programacion.updateMany({ where: { equipoId: id }, data: { activa: false } });
}

export async function actualizar(u: UsuarioSesion, id: number, datos: Datos) {
  const antes = await obtener(u, id);
  return prisma.$transaction(async (tx) => {
    if (datos.estado === 'DADO_DE_BAJA' && antes.estado !== 'DADO_DE_BAJA') await validarBaja(id, tx);
    const e = await repo.actualizar(id, conFechas(datos), tx);
    await auditar(u.id, 'ACTUALIZAR', 'equipo', id, { codigo: e.codigo, estadoAntes: antes.estado, estado: e.estado }, tx);
    return e;
  });
}

/** Solo se elimina un equipo registrado por error (sin historial); los demás se dan de baja. */
export async function eliminar(u: UsuarioSesion, id: number) {
  const e = await obtener(u, id);
  await repo.eliminar(id); // si tiene órdenes, solicitudes o programaciones, la base lo impide y no se borra nada
  await Promise.all(e.fotos.map((f) => rm(rutaEnDisco(f.id), { force: true })));
  await auditar(u.id, 'ELIMINAR', 'equipo', id, { codigo: e.codigo });
}

export async function hojaDeVida(u: UsuarioSesion, id: number) {
  const equipo = await obtener(u, id);
  const ordenes = (await repo.intervenciones(id)).map(({ movimientos, ...o }) => {
    const usados = new Map<number, { nombre: string; cantidad: number }>();
    let costoRepuestos = 0;
    for (const m of movimientos) {
      const r = usados.get(m.repuesto.id) ?? { nombre: m.repuesto.nombre, cantidad: 0 };
      r.cantidad -= m.cantidad;
      usados.set(m.repuesto.id, r);
      costoRepuestos -= m.cantidad * Number(m.costoUnitario);
    }
    return {
      id: o.id, numero: numeroOrden(o.id), tipo: o.tipo, estado: o.estado, titulo: o.titulo, diagnostico: o.diagnostico, tecnico: o.tecnico?.nombre ?? null,
      creadaEn: o.creadaEn, finalizadaEn: o.finalizadaEn, actividades: o.actividades, repuestos: [...usados.values()].filter((r) => r.cantidad > 0),
      costo: Number(o.costoManoObra) + costoRepuestos,
    };
  });
  return {
    equipo, ordenes,
    resumen: {
      total: ordenes.length, correctivos: ordenes.filter((o) => o.tipo === 'CORRECTIVO' && o.estado !== 'CANCELADA').length,
      preventivos: ordenes.filter((o) => o.tipo === 'PREVENTIVO' && o.estado !== 'CANCELADA').length, costoTotal: ordenes.reduce((s, o) => s + o.costo, 0),
    },
  };
}

/** Registra o actualiza el computador que detectó la aplicación de escritorio, identificándolo por su serial. */
export async function registrarDetectado(u: UsuarioSesion, d: z.output<typeof deteccionEsquema>) {
  const { codigo, tipoId, areaId, serial, ...caracteristicas } = d;
  const existente = await repo.porSerial(serial);
  if (existente) {
    const e = await repo.actualizar(existente.id, caracteristicas);
    await auditar(u.id, 'ACTUALIZAR_DETECTADO', 'equipo', e.id, { antes: { cpu: existente.cpu, ramGb: existente.ramGb, discoGb: existente.discoGb, sistemaOperativo: existente.sistemaOperativo }, despues: { cpu: e.cpu, ramGb: e.ramGb, discoGb: e.discoGb, sistemaOperativo: e.sistemaOperativo } });
    return { creado: false, equipo: e };
  }
  if (!codigo || !tipoId || !areaId) {
    throw invalido('El equipo no está registrado. Complete código, tipo y área.', {
      ...(!codigo && { codigo: 'Campo obligatorio' }), ...(!tipoId && { tipoId: 'Seleccione una opción' }), ...(!areaId && { areaId: 'Seleccione una opción' }),
    });
  }
  const e = await repo.crear({ ...caracteristicas, serial, codigo: codigo.toUpperCase(), tipoId, areaId });
  await auditar(u.id, 'CREAR_DETECTADO', 'equipo', e.id, { codigo: e.codigo });
  return { creado: true, equipo: e };
}
export const buscarPorSerial = async (serial: string) => ({ equipo: await repo.porSerial(serial) });

export async function agregarFoto(u: UsuarioSesion, id: number, archivo?: Express.Multer.File) {
  await obtener(u, id);
  if ((await repo.contarFotos(id)) >= 8) throw conflicto('El equipo ya tiene 8 fotos');
  return guardarImagen(archivo && { nombre: archivo.originalname, bytes: archivo.buffer }, 'FOTO_EQUIPO', u.id, { equipoId: id });
}
export async function quitarFoto(u: UsuarioSesion, id: number, fotoId: string) {
  const e = await obtener(u, id);
  if (!e.fotos.some((f) => f.id === fotoId)) throw noEncontrado('Foto');
  await eliminarImagen(fotoId);
}
