import { z } from 'zod';
import { ESTADOS_EQUIPO, PRIORIDADES, ROLES, TIPOS_ORDEN, UNIDADES_FRECUENCIA } from './catalogos';
import { ESTADOS_ORDEN } from './ordenes';

/** Validaciones de entrada. La API siempre las aplica; los clientes las reutilizan en sus formularios. */
const vacioANull = (v: unknown) => (v === '' || v === undefined ? null : v);
const texto = (max: number, min = 1) =>
  z.string({ error: 'Campo obligatorio' }).trim().min(min, min > 1 ? `Mínimo ${min} caracteres` : 'Campo obligatorio').max(max, `Máximo ${max} caracteres`);
const textoOpc = (max: number) => z.preprocess(vacioANull, z.string().trim().max(max, `Máximo ${max} caracteres`).nullable());
const id = z.coerce.number({ error: 'Seleccione una opción' }).int().positive('Seleccione una opción');
const idOpc = z.preprocess(vacioANull, z.coerce.number().int().positive().nullable());
const fecha = z.string({ error: 'Fecha obligatoria' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida')
  .refine((s) => { const d = new Date(`${s}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s); }, 'Fecha no válida');
const fechaOpc = z.preprocess(vacioANull, fecha.nullable());
const enteroOpc = (max: number) => z.preprocess(vacioANull, z.coerce.number().int().min(0).max(max).nullable());
const dinero = z.coerce.number({ error: 'Valor no válido' }).min(0, 'No puede ser negativo').max(999_999_999);

export const claveNueva = z.string({ error: 'Campo obligatorio' }).min(10, 'Mínimo 10 caracteres').max(128)
  .regex(/[a-zA-Z]/, 'Debe incluir letras').regex(/\d/, 'Debe incluir números');
const correo = z.string({ error: 'Campo obligatorio' }).trim().toLowerCase().pipe(z.email('Correo no válido').max(150));

export const loginEsquema = z.object({ correo, clave: z.string({ error: 'Campo obligatorio' }).min(1, 'Campo obligatorio').max(128) });
export const recuperarEsquema = z.object({ correo });
export const restablecerEsquema = z.object({ token: z.string().min(20).max(200), clave: claveNueva });
export const cambiarClaveEsquema = z.object({ claveActual: z.string().min(1, 'Campo obligatorio').max(128), claveNueva });
export const perfilEsquema = z.object({ nombre: texto(120, 3), telefono: textoOpc(30) });

export const usuarioEsquema = z.object({
  nombre: texto(120, 3), correo, rol: z.enum(ROLES), telefono: textoOpc(30), areaId: idOpc, activo: z.boolean().default(true),
});
export const sedeEsquema = z.object({ nombre: texto(100), ciudad: texto(80), direccion: textoOpc(200), activo: z.boolean().default(true) });
export const areaEsquema = z.object({ nombre: texto(100), sedeId: id, activo: z.boolean().default(true) });
export const tipoEquipoEsquema = z.object({ nombre: texto(60) });

export const equipoEsquema = z.object({
  codigo: texto(30).transform((s) => s.toUpperCase()), serial: texto(80), tipoId: id, marca: texto(60), modelo: texto(80),
  cpu: textoOpc(120), ramGb: enteroOpc(4096), discoGb: enteroOpc(1_000_000), sistemaOperativo: textoOpc(100),
  responsableId: idOpc, areaId: id, estado: z.enum(ESTADOS_EQUIPO).default('OPERATIVO'),
  fechaCompra: fechaOpc, garantiaHasta: fechaOpc, observaciones: textoOpc(1000),
}).refine((e) => !e.fechaCompra || !e.garantiaHasta || e.garantiaHasta >= e.fechaCompra, {
  path: ['garantiaHasta'], message: 'La garantía no puede terminar antes de la compra',
});

/** Características que detecta la aplicación de escritorio. */
export const deteccionEsquema = z.object({
  serial: texto(80), marca: texto(60), modelo: texto(80), cpu: textoOpc(120),
  ramGb: enteroOpc(4096), discoGb: enteroOpc(1_000_000), sistemaOperativo: textoOpc(100),
  // Solo se usan cuando el equipo todavía no existe:
  codigo: z.string().trim().max(30).optional(), tipoId: idOpc.optional(), areaId: idOpc.optional(),
});

export const ordenEsquema = z.object({
  tipo: z.enum(TIPOS_ORDEN), prioridad: z.enum(PRIORIDADES).default('MEDIA'), titulo: texto(150, 5), descripcion: texto(2000, 5),
  equipoId: id, tecnicoId: idOpc, fechaLimite: fechaOpc, plantillaId: idOpc,
});
export const ordenEditarEsquema = z.object({
  prioridad: z.enum(PRIORIDADES), titulo: texto(150, 5), descripcion: texto(2000, 5), fechaLimite: fechaOpc,
});
export const asignarEsquema = z.object({ tecnicoId: id });
export const estadoOrdenEsquema = z.object({ estado: z.enum(ESTADOS_ORDEN), comentario: textoOpc(500) });
export const trabajoOrdenEsquema = z.object({ diagnostico: textoOpc(2000), costoManoObra: dinero.default(0) });
export const actividadEsquema = z.object({ descripcion: texto(500, 3), minutos: z.coerce.number().int().min(0).max(1440).default(0) });
export const usoRepuestoEsquema = z.object({ repuestoId: id, cantidad: z.coerce.number().int().positive('Debe ser mayor que cero').max(10_000) });
export const respuestasChecklistEsquema = z.object({
  respuestas: z.array(z.object({ itemId: id, cumple: z.boolean().nullable(), observacion: textoOpc(300) })).min(1).max(100),
});
export const firmaEsquema = z.object({
  recibidoPor: texto(120, 3),
  imagen: z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/, 'Firma no válida').max(700_000, 'La firma es demasiado grande'),
});

export const plantillaEsquema = z.object({
  nombre: texto(120, 3), tipoEquipoId: id, activo: z.boolean().default(true),
  items: z.array(z.object({ id: z.number().int().positive().optional(), texto: texto(200, 3), obligatorio: z.boolean().default(true) })).min(1, 'Agregue al menos un punto').max(60),
});

const programacionBase = {
  nombre: texto(150, 5), descripcion: texto(1000, 5), tecnicoId: idOpc, plantillaId: idOpc,
  frecuenciaValor: z.coerce.number().int().min(1, 'Debe ser mayor que cero').max(365), frecuenciaUnidad: z.enum(UNIDADES_FRECUENCIA),
  anticipacionDias: z.coerce.number().int().min(0).max(60).default(7), proximaFecha: fecha,
};
export const programacionEsquema = z.object({
  ...programacionBase, alcance: z.enum(['EQUIPO', 'AREA', 'SEDE']), equipoId: idOpc, areaId: idOpc, sedeId: idOpc,
}).superRefine((p, ctx) => {
  const campo = ({ EQUIPO: 'equipoId', AREA: 'areaId', SEDE: 'sedeId' } as const)[p.alcance];
  if (!p[campo]) ctx.addIssue({ code: 'custom', path: [campo], message: 'Seleccione una opción' });
});
export const programacionEditarEsquema = z.object({ ...programacionBase, activa: z.boolean().default(true) });

export const solicitudEsquema = z.object({ equipoId: id, titulo: texto(150, 5), descripcion: texto(2000, 10) });
export const convertirSolicitudEsquema = z.object({
  prioridad: z.enum(PRIORIDADES).default('MEDIA'), tecnicoId: idOpc, fechaLimite: fechaOpc, plantillaId: idOpc,
});
export const rechazarSolicitudEsquema = z.object({ motivo: texto(500, 5) });

export const repuestoEsquema = z.object({
  codigo: texto(30).transform((s) => s.toUpperCase()), nombre: texto(120), unidad: texto(20).default('unidad'),
  stockMinimo: z.coerce.number().int().min(0).max(100_000), costoUnitario: dinero, activo: z.boolean().default(true),
});
export const movimientoEsquema = z.object({
  tipo: z.enum(['ENTRADA', 'SALIDA', 'AJUSTE']), motivo: texto(300, 3),
  /** ENTRADA y SALIDA: cantidad que se mueve. AJUSTE: existencias reales contadas. */
  cantidad: z.coerce.number({ error: 'Cantidad no válida' }).int().min(0).max(100_000),
}).refine((m) => m.tipo === 'AJUSTE' || m.cantidad > 0, { path: ['cantidad'], message: 'Debe ser mayor que cero' });

export const paginacionEsquema = z.object({
  pagina: z.coerce.number().int().min(1).default(1), porPagina: z.coerce.number().int().min(1).max(100).default(20),
  buscar: z.string().trim().max(100).optional(),
});
export const rangoEsquema = z.object({
  desde: fecha.optional(), hasta: fecha.optional(), sedeId: z.coerce.number().int().positive().optional(), tecnicoId: z.coerce.number().int().positive().optional(),
});

/** Convierte un error de Zod en { campo: mensaje } para los formularios. */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const r: Record<string, string> = {};
  for (const i of error.issues) r[i.path.join('.') || '_'] ??= i.message;
  return r;
}
