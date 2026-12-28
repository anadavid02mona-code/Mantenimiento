import { aISO, etiqueta, numeroOrden } from '@mantenimiento/shared';
import { readFile } from 'node:fs/promises';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { prisma } from '../../nucleo/prisma';
import { rutaEnDisco } from '../archivos/archivos.servicio';
import { condicion as condicionEquipo, include, type Filtros as FiltrosEquipo } from '../equipos/equipos.repositorio';
import { condicion as condicionOrden, resumen, type Filtros as FiltrosOrden } from '../ordenes/ordenes.repositorio';
import { obtener } from '../ordenes/ordenes.servicio';
import { dinero, fechaHora, informeOrdenPdf, tablaExcel, tablaPdf, type Tabla } from './documentos';

export type Formato = 'pdf' | 'xlsx';
const MAX_FILAS = 5000;
const dia = (f?: Date | null) => (f ? aISO(f) : null);
const corte = (n: number) => `${n} registros${n === MAX_FILAS ? ' (límite del reporte: use más filtros)' : ''}`;
const generar = async (formato: Formato, t: Tabla) => ({ nombre: `${t.titulo.toLowerCase().replaceAll(' ', '-')}-${aISO(new Date())}.${formato}`, contenido: await (formato === 'pdf' ? tablaPdf(t) : tablaExcel(t)) });

export async function ordenes(u: UsuarioSesion, formato: Formato, f: FiltrosOrden) {
  const filas = await prisma.orden.findMany({
    where: condicionOrden(u, f), orderBy: { id: 'desc' }, take: MAX_FILAS, select: { ...resumen, costoManoObra: true, movimientos: { select: { cantidad: true, costoUnitario: true } } },
  });
  return generar(formato, {
    titulo: 'Reporte de órdenes', subtitulo: `${f.desde || f.hasta ? `Creadas del ${f.desde ?? 'inicio'} al ${f.hasta ?? 'hoy'} · ` : ''}${corte(filas.length)}`,
    columnas: [{ titulo: 'Orden', ancho: 11 }, { titulo: 'Título', ancho: 36 }, { titulo: 'Equipo', ancho: 13 }, { titulo: 'Sede', ancho: 18 }, { titulo: 'Tipo', ancho: 12 }, { titulo: 'Prioridad', ancho: 10 }, { titulo: 'Estado', ancho: 16 }, { titulo: 'Técnico', ancho: 20 }, { titulo: 'Creada', ancho: 12 }, { titulo: 'Límite', ancho: 12 }, { titulo: 'Costo', ancho: 13, formato: 'dinero' }],
    filas: filas.map((o) => [
      numeroOrden(o.id), o.titulo, o.equipo.codigo, o.equipo.area.sede.nombre, etiqueta(o.tipo), etiqueta(o.prioridad), etiqueta(o.estado), o.tecnico?.nombre ?? null,
      aISO(new Date(o.creadaEn.getTime() - 5 * 3_600_000)), dia(o.fechaLimite), Number(o.costoManoObra) - o.movimientos.reduce((s, m) => s + m.cantidad * Number(m.costoUnitario), 0),
    ]),
  });
}
export async function equipos(u: UsuarioSesion, formato: Formato, f: Omit<FiltrosEquipo, 'pagina' | 'porPagina'>) {
  const filas = await prisma.equipo.findMany({ where: condicionEquipo(u, f), include, orderBy: { codigo: 'asc' }, take: MAX_FILAS });
  return generar(formato, {
    titulo: 'Inventario de equipos', subtitulo: corte(filas.length),
    columnas: [{ titulo: 'Código', ancho: 12 }, { titulo: 'Serial', ancho: 18 }, { titulo: 'Tipo', ancho: 14 }, { titulo: 'Marca y modelo', ancho: 26 }, { titulo: 'CPU', ancho: 24 }, { titulo: 'RAM (GB)', ancho: 9 }, { titulo: 'Disco (GB)', ancho: 10 }, { titulo: 'Ubicación', ancho: 28 }, { titulo: 'Responsable', ancho: 20 }, { titulo: 'Estado', ancho: 16 }, { titulo: 'Garantía', ancho: 12 }],
    filas: filas.map((e) => [e.codigo, e.serial, e.tipo.nombre, `${e.marca} ${e.modelo}`, e.cpu, e.ramGb, e.discoGb, `${e.area.sede.nombre} / ${e.area.nombre}`, e.responsable?.nombre ?? null, etiqueta(e.estado), dia(e.garantiaHasta)]),
  });
}
export async function repuestos(formato: Formato) {
  const filas = await prisma.repuesto.findMany({ where: { activo: true }, orderBy: { nombre: 'asc' }, take: MAX_FILAS });
  return generar(formato, {
    titulo: 'Existencias de repuestos', subtitulo: corte(filas.length),
    columnas: [{ titulo: 'Código', ancho: 14 }, { titulo: 'Repuesto', ancho: 36 }, { titulo: 'Unidad', ancho: 12 }, { titulo: 'Existencias', ancho: 12 }, { titulo: 'Mínimo', ancho: 10 }, { titulo: 'Alerta', ancho: 12 }, { titulo: 'Costo unitario', ancho: 15, formato: 'dinero' }, { titulo: 'Valor total', ancho: 15, formato: 'dinero' }],
    filas: filas.map((r) => [r.codigo, r.nombre, r.unidad, r.existencias, r.stockMinimo, r.existencias <= r.stockMinimo ? 'Stock bajo' : null, Number(r.costoUnitario), r.existencias * Number(r.costoUnitario)]),
  });
}

export async function informeOrden(u: UsuarioSesion, id: number) {
  const o = await obtener(u, id);
  const leer = (a: { id: string }) => readFile(rutaEnDisco(a.id)).catch(() => null);
  const contenido = await informeOrdenPdf({
    numero: o.numero, titulo: o.titulo, estado: etiqueta(o.estado), recibidoPor: o.recibidoPor,
    datos: [
      ['Equipo', `${o.equipo.codigo} — ${o.equipo.marca} ${o.equipo.modelo} (serial ${o.equipo.serial})`], ['Ubicación', `${o.equipo.area.sede.nombre} / ${o.equipo.area.nombre}`],
      ['Tipo y prioridad', `${etiqueta(o.tipo)}, prioridad ${etiqueta(o.prioridad).toLowerCase()}`], ['Técnico', o.tecnico?.nombre ?? 'Sin asignar'],
      ['Creada', fechaHora(o.creadaEn)], ['Iniciada', fechaHora(o.iniciadaEn)], ['Finalizada', fechaHora(o.finalizadaEn)],
    ],
    secciones: [
      { titulo: 'Descripción', lineas: [o.descripcion] }, { titulo: 'Diagnóstico', lineas: o.diagnostico ? [o.diagnostico] : [] },
      { titulo: 'Actividades', lineas: o.actividades.map((a) => `• ${a.descripcion}${a.minutos ? ` (${a.minutos} min)` : ''}`) },
      ...(o.checklist ? [{ titulo: `Lista de chequeo: ${o.checklist.nombre}`, lineas: o.checklist.items.map((i) => `[${i.cumple === null ? 'Sin revisar' : i.cumple ? 'Cumple' : 'No cumple'}] ${i.texto}${i.observacion ? ` — ${i.observacion}` : ''}`) }] : []),
      { titulo: 'Repuestos', lineas: o.repuestos.map((r) => `• ${r.nombre} × ${r.cantidad} — ${dinero(r.costo)}`) },
      { titulo: 'Historial', lineas: o.historial.map((h) => `${fechaHora(h.creadoEn)} — ${etiqueta(h.hacia)} (${h.usuario?.nombre ?? 'Sistema'})${h.comentario ? `: ${h.comentario}` : ''}`) },
    ],
    totales: [['Mano de obra', dinero(o.costoManoObra)], ['Repuestos', dinero(o.costoRepuestos)], ['Total', dinero(o.costoTotal)]],
    imagenes: (await Promise.all(o.evidencias.map(leer))).filter((b) => b !== null), firma: o.firma && (await leer(o.firma)),
  });
  return { nombre: `informe-${o.numero}.pdf`, contenido };
}
