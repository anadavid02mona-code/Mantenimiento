import {
  ESTADOS_EN_TRABAJO, ESTADOS_ABIERTOS, aISO, deISO, etiqueta, hoyColombia, numeroOrden, puedeTransicionar, transicionesPermitidas,
  type EstadoOrden, type actividadEsquema, type firmaEsquema, type ordenEditarEsquema, type ordenEsquema, type respuestasChecklistEsquema, type trabajoOrdenEsquema, type usoRepuestoEsquema,
} from '@mantenimiento/shared';
import { rm } from 'node:fs/promises';
import type { z } from 'zod';
import { auditar } from '../../nucleo/auditar';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { conflicto, invalido, noEncontrado, prohibido } from '../../nucleo/errores';
import { prisma, type Db } from '../../nucleo/prisma';
import { guardarImagen, rutaEnDisco } from '../archivos/archivos.servicio';
import { activaPara } from '../checklists/checklists.repositorio';
import { administradores, crear as notificar } from '../notificaciones/notificaciones.repositorio';
import { mover } from '../repuestos/repuestos.servicio';
import * as repo from './ordenes.repositorio';

export const estaVencida = (o: { estado: EstadoOrden; fechaLimite: Date | null }) =>
  ESTADOS_ABIERTOS.includes(o.estado) && !!o.fechaLimite && o.fechaLimite < hoyColombia();

/** Da forma a la orden para los clientes: checklist con respuestas, repuestos netos, costos y qué puede hacer este usuario. */
export function presentar(u: UsuarioSesion, o: repo.OrdenCompleta) {
  const { movimientos, plantilla, respuestas, archivos, costoManoObra, ...resto } = o;
  const repuestos = new Map<number, { repuestoId: number; codigo: string; nombre: string; unidad: string; cantidad: number; costo: number }>();
  for (const m of movimientos) {
    const r = repuestos.get(m.repuestoId) ?? { repuestoId: m.repuestoId, codigo: m.repuesto.codigo, nombre: m.repuesto.nombre, unidad: m.repuesto.unidad, cantidad: 0, costo: 0 };
    r.cantidad -= m.cantidad;
    r.costo -= m.cantidad * Number(m.costoUnitario);
    repuestos.set(m.repuestoId, r);
  }
  const usados = [...repuestos.values()].filter((r) => r.cantidad > 0);
  const respuestaDe = new Map(respuestas.map((r) => [r.itemId, r]));
  const manoObra = Number(costoManoObra);
  const costoRepuestos = usados.reduce((s, r) => s + r.costo, 0);
  const atiende = u.rol !== 'USUARIO';
  return {
    ...resto, numero: numeroOrden(o.id), vencida: estaVencida(o),
    checklist: plantilla && {
      nombre: plantilla.nombre,
      items: plantilla.items.filter((i) => i.activo || respuestaDe.has(i.id)).map((i) => ({
        itemId: i.id, texto: i.texto, obligatorio: i.obligatorio, cumple: respuestaDe.get(i.id)?.cumple ?? null, observacion: respuestaDe.get(i.id)?.observacion ?? null,
      })),
    },
    repuestos: usados, costoManoObra: manoObra, costoRepuestos, costoTotal: manoObra + costoRepuestos,
    evidencias: archivos.filter((a) => a.categoria === 'EVIDENCIA'), firma: archivos.find((a) => a.categoria === 'FIRMA') ?? null,
    permisos: {
      estados: transicionesPermitidas(o.estado, u.rol), editarTrabajo: atiende && ESTADOS_EN_TRABAJO.includes(o.estado),
      firmar: atiende && [...ESTADOS_EN_TRABAJO, 'FINALIZADA'].includes(o.estado), asignar: u.rol === 'ADMINISTRADOR' && ESTADOS_ABIERTOS.includes(o.estado),
    },
  };
}
export type OrdenDetalle = ReturnType<typeof presentar>;

export async function obtener(u: UsuarioSesion, id: number, db: Db = prisma) {
  const o = await repo.obtener(u, id, db);
  if (!o) throw noEncontrado('Orden');
  return presentar(u, o);
}
export async function listar(u: UsuarioSesion, f: Parameters<typeof repo.listar>[1]) {
  const r = await repo.listar(u, f);
  return { ...r, datos: r.datos.map((o) => ({ ...o, numero: numeroOrden(o.id), vencida: estaVencida(o) })) };
}
/** Órdenes completas del técnico, para que el móvil las guarde y trabaje sin conexión. */
export const paraTrabajar = async (u: UsuarioSesion) => (await repo.completasDe(u)).map((o) => presentar(u, o));

/** Abre una transacción con la orden bloqueada, aplica el cambio y devuelve la orden actualizada. */
function conOrden(u: UsuarioSesion, id: number, cambio: (o: repo.OrdenCompleta, tx: Db) => Promise<void>) {
  return prisma.$transaction(async (tx) => {
    const o = await repo.bloquear(u, id, tx);
    if (!o) throw noEncontrado('Orden');
    await cambio(o, tx);
    return obtener(u, id, tx);
  }, { timeout: 15_000 });
}
function exigirTrabajo(o: { estado: EstadoOrden }) {
  if (!ESTADOS_EN_TRABAJO.includes(o.estado)) throw conflicto(`La orden está ${etiqueta(o.estado).toLowerCase()}: inicie el trabajo para registrar cambios`);
}

async function validarTecnico(id: number, db: Db) {
  const t = await db.usuario.findUnique({ where: { id } });
  if (!t?.activo || t.rol !== 'TECNICO') throw invalido('Revise los datos ingresados', { tecnicoId: 'Seleccione un técnico activo' });
}
const avisarAsignacion = (tecnicoId: number, o: { id: number; titulo: string }, historialId: number, db: Db) =>
  notificar([tecnicoId], { clave: `asig-${o.id}-${historialId}`, tipo: 'ASIGNACION', ordenId: o.id, titulo: 'Nueva orden asignada', mensaje: `${numeroOrden(o.id)}: ${o.titulo}` }, db);

/** Crea la orden con su historial y su aviso. La usan el alta manual, las solicitudes y los preventivos. */
export async function crearOrden(
  db: Db, creadaPorId: number | null, d: z.output<typeof ordenEsquema>, origen: { solicitudId?: number; programacionId?: number; fechaProgramada?: Date } = {},
) {
  const equipo = await db.equipo.findUnique({ where: { id: d.equipoId } });
  if (!equipo) throw invalido('Revise los datos ingresados', { equipoId: 'El equipo no existe' });
  if (equipo.estado === 'DADO_DE_BAJA') throw conflicto('El equipo está dado de baja');
  if (d.tecnicoId) await validarTecnico(d.tecnicoId, db);
  if (d.fechaLimite && !origen.programacionId && d.fechaLimite < aISO(hoyColombia())) throw invalido('Revise los datos ingresados', { fechaLimite: 'No puede ser una fecha pasada' });
  const plantillaId = d.plantillaId ?? (d.tipo === 'PREVENTIVO' ? await activaPara(equipo.tipoId, db) : null);
  const o = await repo.crear({
    ...d, ...origen, plantillaId, creadaPorId, fechaLimite: d.fechaLimite && deISO(d.fechaLimite), estado: d.tecnicoId ? 'ASIGNADA' : 'PENDIENTE',
  }, db);
  await repo.anotarHistorial({ ordenId: o.id, hacia: 'PENDIENTE', usuarioId: creadaPorId, comentario: origen.programacionId ? 'Generada por la programación preventiva' : null }, db);
  if (d.tecnicoId) {
    const h = await repo.anotarHistorial({ ordenId: o.id, desde: 'PENDIENTE', hacia: 'ASIGNADA', usuarioId: creadaPorId }, db);
    await avisarAsignacion(d.tecnicoId, o, h.id, db);
  }
  await auditar(creadaPorId, 'CREAR', 'orden', o.id, { tipo: o.tipo, equipo: equipo.codigo }, db);
  return o;
}
export const crear = (u: UsuarioSesion, d: z.output<typeof ordenEsquema>) =>
  prisma.$transaction(async (tx) => obtener(u, (await crearOrden(tx, u.id, d)).id, tx));

export const editar = (u: UsuarioSesion, id: number, d: z.output<typeof ordenEditarEsquema>) => conOrden(u, id, async (o, tx) => {
  if (!ESTADOS_ABIERTOS.includes(o.estado)) throw conflicto('La orden ya no se puede editar');
  await repo.actualizar(id, { ...d, fechaLimite: d.fechaLimite && deISO(d.fechaLimite) }, tx);
  await auditar(u.id, 'ACTUALIZAR', 'orden', id, { ...d }, tx);
});

export const asignar = (u: UsuarioSesion, id: number, tecnicoId: number) => conOrden(u, id, async (o, tx) => {
  if (!ESTADOS_ABIERTOS.includes(o.estado)) throw conflicto('La orden ya no se puede asignar');
  if (o.tecnicoId === tecnicoId) throw conflicto('La orden ya está asignada a ese técnico');
  await validarTecnico(tecnicoId, tx);
  const estado = o.estado === 'PENDIENTE' ? 'ASIGNADA' : o.estado;
  await repo.actualizar(id, { tecnicoId, estado }, tx);
  const h = await repo.anotarHistorial({ ordenId: id, desde: o.estado, hacia: estado, usuarioId: u.id, comentario: o.tecnico ? `Reasignada: antes la atendía ${o.tecnico.nombre}` : null }, tx);
  await avisarAsignacion(tecnicoId, o, h.id, tx);
  await auditar(u.id, 'ASIGNAR', 'orden', id, { antes: o.tecnicoId, despues: tecnicoId }, tx);
});

/** Lo que debe estar completo antes de finalizar. */
function pendientesParaFinalizar(o: repo.OrdenCompleta) {
  const faltan: string[] = [];
  if (!o.diagnostico) faltan.push('el diagnóstico');
  if (!o.actividades.length) faltan.push('al menos una actividad');
  const respondidos = new Set(o.respuestas.filter((r) => r.cumple !== null).map((r) => r.itemId));
  const sinResponder = o.plantilla?.items.filter((i) => i.activo && i.obligatorio && !respondidos.has(i.id)).length ?? 0;
  if (sinResponder) faltan.push(`${sinResponder} punto(s) obligatorio(s) de la lista de chequeo`);
  return faltan;
}

export async function cambiarEstado(u: UsuarioSesion, id: number, hacia: EstadoOrden, comentario: string | null) {
  let firmaRetirada: string | undefined;
  const r = await conOrden(u, id, async (o, tx) => {
    if (hacia === 'ASIGNADA') throw conflicto('Para asignar la orden seleccione un técnico');
    if (!puedeTransicionar(o.estado, hacia, u.rol)) {
      if (puedeTransicionar(o.estado, hacia, 'ADMINISTRADOR')) throw prohibido(`Solo un administrador puede pasar la orden a ${etiqueta(hacia)}`);
      throw conflicto(`La orden no puede pasar de ${etiqueta(o.estado)} a ${etiqueta(hacia)}`);
    }
    const reabre = o.estado === 'FINALIZADA' && hacia === 'EN_PROCESO';
    if ((hacia === 'CANCELADA' || hacia === 'EN_ESPERA_REPUESTO' || reabre) && !comentario) throw invalido('Explique el motivo', { comentario: 'Campo obligatorio' });
    if (hacia === 'FINALIZADA') {
      const faltan = pendientesParaFinalizar(o);
      if (faltan.length) throw conflicto(`Para finalizar falta ${faltan.join(', ')}`);
    }
    const firma = o.archivos.find((a) => a.categoria === 'FIRMA');
    if (hacia === 'CERRADA' && !firma) throw conflicto('Para cerrar falta la firma de recibido');

    const ahora = new Date();
    await repo.actualizar(id, {
      estado: hacia, ...(hacia === 'EN_PROCESO' && !o.iniciadaEn && { iniciadaEn: ahora }),
      ...(hacia === 'FINALIZADA' && { finalizadaEn: ahora }), ...(hacia === 'CERRADA' && { cerradaEn: ahora }),
      ...(reabre && { finalizadaEn: null, recibidoPor: null }),
    }, tx);
    if (reabre && firma) { // lo firmado ya no corresponde al trabajo final
      await tx.archivo.delete({ where: { id: firma.id } });
      firmaRetirada = firma.id;
    }
    const h = await repo.anotarHistorial({ ordenId: id, desde: o.estado, hacia, comentario, usuarioId: u.id }, tx);
    await actualizarEquipo(o, hacia, tx);
    await notificar([...(await administradores(tx)), o.tecnicoId, o.solicitud?.reportadaPorId].filter((x) => x !== u.id), {
      clave: `estado-${id}-${h.id}`, tipo: 'ESTADO', ordenId: id, titulo: `Orden ${etiqueta(hacia).toLowerCase()}`, mensaje: `${numeroOrden(id)} (${o.equipo.codigo}): ${o.titulo}`,
    }, tx);
    await auditar(u.id, 'CAMBIAR_ESTADO', 'orden', id, { desde: o.estado, hacia, comentario }, tx);
  });
  if (firmaRetirada) await rm(rutaEnDisco(firmaRetirada), { force: true });
  return r;
}

/** El equipo está «en mantenimiento» mientras tenga una orden en trabajo. */
async function actualizarEquipo(o: { id: number; equipoId: number }, hacia: EstadoOrden, db: Db) {
  if (ESTADOS_EN_TRABAJO.includes(hacia)) {
    await db.equipo.updateMany({ where: { id: o.equipoId, estado: { not: 'DADO_DE_BAJA' } }, data: { estado: 'EN_MANTENIMIENTO' } });
  } else if (!(await repo.otrasEnTrabajo(o.equipoId, o.id, db))) {
    await db.equipo.updateMany({ where: { id: o.equipoId, estado: 'EN_MANTENIMIENTO' }, data: { estado: 'OPERATIVO' } });
  }
}

export const guardarTrabajo = (u: UsuarioSesion, id: number, d: z.output<typeof trabajoOrdenEsquema>) => conOrden(u, id, async (o, tx) => {
  exigirTrabajo(o);
  await repo.actualizar(id, d, tx);
});
export const agregarActividad = (u: UsuarioSesion, id: number, d: z.output<typeof actividadEsquema>) => conOrden(u, id, async (o, tx) => {
  exigirTrabajo(o);
  await tx.actividadOrden.create({ data: { ...d, ordenId: id, usuarioId: u.id } });
});
export const quitarActividad = (u: UsuarioSesion, id: number, actividadId: number) => conOrden(u, id, async (o, tx) => {
  exigirTrabajo(o);
  if (!(await tx.actividadOrden.deleteMany({ where: { id: actividadId, ordenId: id } })).count) throw noEncontrado('Actividad');
});
export const responderChecklist = (u: UsuarioSesion, id: number, { respuestas }: z.output<typeof respuestasChecklistEsquema>) => conOrden(u, id, async (o, tx) => {
  exigirTrabajo(o);
  const validos = new Set(o.plantilla?.items.map((i) => i.id));
  for (const { itemId, cumple, observacion } of respuestas) {
    if (!validos.has(itemId)) throw invalido('La respuesta no corresponde a la lista de esta orden');
    await tx.respuestaChecklist.upsert({ where: { ordenId_itemId: { ordenId: id, itemId } }, create: { ordenId: id, itemId, cumple, observacion }, update: { cumple, observacion } });
  }
});

export const usarRepuesto = (u: UsuarioSesion, id: number, d: z.output<typeof usoRepuestoEsquema>) => conOrden(u, id, async (o, tx) => {
  exigirTrabajo(o);
  await mover(tx, u, d.repuestoId, 'SALIDA', d.cantidad, `Usado en ${numeroOrden(id)}`, id);
  await auditar(u.id, 'USAR_REPUESTO', 'orden', id, { ...d }, tx);
});
export const devolverRepuesto = (u: UsuarioSesion, id: number, d: z.output<typeof usoRepuestoEsquema>) => conOrden(u, id, async (o, tx) => {
  exigirTrabajo(o);
  await mover(tx, u, d.repuestoId, 'DEVOLUCION', d.cantidad, `Devuelto de ${numeroOrden(id)}`, id);
  await auditar(u.id, 'DEVOLVER_REPUESTO', 'orden', id, { ...d }, tx);
});

export const agregarEvidencia = (u: UsuarioSesion, id: number, archivo?: Express.Multer.File) => conOrden(u, id, async (o, tx) => {
  exigirTrabajo(o);
  if (o.archivos.filter((a) => a.categoria === 'EVIDENCIA').length >= 12) throw conflicto('La orden ya tiene 12 evidencias');
  await guardarImagen(archivo && { nombre: archivo.originalname, bytes: archivo.buffer }, 'EVIDENCIA', u.id, { ordenId: id }, tx);
});
export async function quitarEvidencia(u: UsuarioSesion, id: number, archivoId: string) {
  const r = await conOrden(u, id, async (o, tx) => {
    exigirTrabajo(o);
    if (!o.archivos.some((a) => a.id === archivoId && a.categoria === 'EVIDENCIA')) throw noEncontrado('Evidencia');
    await tx.archivo.delete({ where: { id: archivoId } });
  });
  await rm(rutaEnDisco(archivoId), { force: true });
  return r;
}

export async function firmar(u: UsuarioSesion, id: number, d: z.output<typeof firmaEsquema>) {
  let anterior: string | undefined;
  const r = await conOrden(u, id, async (o, tx) => {
    if (![...ESTADOS_EN_TRABAJO, 'FINALIZADA'].includes(o.estado)) throw conflicto('La orden no admite firma en su estado actual');
    anterior = o.archivos.find((a) => a.categoria === 'FIRMA')?.id;
    if (anterior) await tx.archivo.delete({ where: { id: anterior } });
    await guardarImagen({ nombre: 'firma.png', bytes: Buffer.from(d.imagen.split(',')[1]!, 'base64') }, 'FIRMA', u.id, { ordenId: id }, tx);
    await repo.actualizar(id, { recibidoPor: d.recibidoPor }, tx);
    await auditar(u.id, 'FIRMAR', 'orden', id, { recibidoPor: d.recibidoPor }, tx);
  });
  if (anterior) await rm(rutaEnDisco(anterior), { force: true });
  return r;
}
