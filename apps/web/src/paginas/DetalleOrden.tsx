import {
  PRIORIDADES, actividadEsquema, asignarEsquema, etiqueta, firmaEsquema, ordenEditarEsquema, respuestasChecklistEsquema, trabajoOrdenEsquema, usoRepuestoEsquema,
  type EstadoOrden, type ItemRespondido, type OrdenDetalle, type Pagina, type Repuesto,
} from '@mantenimiento/shared';
import { useQuery } from '@tanstack/react-query';
import { FileDown, Pencil, Signature, Undo2, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { z } from 'zod';
import { Firma } from '../componentes/Firma';
import { Fotos } from '../componentes/Fotos';
import { Alerta, AreaTexto, Boton, BotonIcono, Consulta, Dato, Encabezado, Entrada, Imagen, Insignia, Modal, PieFormulario, Selector, Tarjeta, useAvisos } from '../componentes/ui';
import { api, descargar, mensajeDe, refrescar } from '../lib/api';
import { dinero, fecha, fechaHora } from '../lib/formato';
import { useFormulario } from '../lib/ganchos';
import { useTecnicos } from './Ordenes';

type Dialogo = 'asignar' | 'editar' | 'firmar' | EstadoOrden | null;
const ACCION: Partial<Record<EstadoOrden, string>> = { EN_PROCESO: 'Iniciar trabajo', EN_ESPERA_REPUESTO: 'Esperar repuesto', FINALIZADA: 'Finalizar', CERRADA: 'Cerrar orden', CANCELADA: 'Cancelar orden' };
const accion = (o: OrdenDetalle, e: EstadoOrden) => (e === 'EN_PROCESO' && o.estado === 'EN_ESPERA_REPUESTO' ? 'Reanudar trabajo' : e === 'EN_PROCESO' && o.estado === 'FINALIZADA' ? 'Reabrir' : ACCION[e] ?? etiqueta(e));

export function DetalleOrden() {
  const { id } = useParams();
  const q = useQuery({ queryKey: ['orden', id], queryFn: () => api.obtener<OrdenDetalle>(`/api/ordenes/${id}`), refetchInterval: 30_000 });
  return <Consulta q={q}>{(o) => <Contenido key={o.id} o={o} />}</Consulta>;
}

function Contenido({ o }: { o: OrdenDetalle }) {
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [error, setError] = useState('');
  const [bajando, setBajando] = useState(false);
  const cerrar = () => setDialogo(null);
  const ruta = `/api/ordenes/${o.id}`;
  const estados = o.permisos.estados.filter((e) => e !== 'ASIGNADA');
  const informe = async () => { setBajando(true); setError(''); try { await descargar(`/api/reportes/ordenes/${o.id}`, `informe-${o.numero}.pdf`); } catch (e) { setError(mensajeDe(e)); } setBajando(false); };
  return (
    <>
      <Encabezado titulo={<span className="flex flex-wrap items-center gap-2">{o.numero}<Insignia valor={o.estado} />{o.vencida && <Insignia valor="VENCIDA" texto="Vencida" />}</span>} detalle={o.titulo}>
        <Boton variante="secundario" icono={FileDown} cargando={bajando} onClick={() => void informe()}>Informe PDF</Boton>
        {o.permisos.asignar && <><Boton variante="secundario" icono={Pencil} onClick={() => setDialogo('editar')}>Editar</Boton><Boton variante={o.tecnico ? 'secundario' : 'principal'} icono={UserPlus} onClick={() => setDialogo('asignar')}>{o.tecnico ? 'Reasignar' : 'Asignar técnico'}</Boton></>}
        {o.permisos.firmar && <Boton variante="secundario" icono={Signature} onClick={() => setDialogo('firmar')}>{o.firma ? 'Cambiar firma' : 'Firma de recibido'}</Boton>}
        {estados.map((e) => <Boton key={e} variante={e === 'CANCELADA' ? 'texto' : ['FINALIZADA', 'CERRADA'].includes(e) || (e === 'EN_PROCESO' && o.estado !== 'FINALIZADA') ? 'principal' : 'secundario'} onClick={() => setDialogo(e)}>{accion(o, e)}</Boton>)}
      </Encabezado>
      {error && <div className="mb-3"><Alerta>{error}</Alerta></div>}
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <Tarjeta titulo="Trabajo solicitado"><p className="whitespace-pre-line">{o.descripcion}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3"><Dato rotulo="Equipo"><Link to={`/equipos/${o.equipo.id}`} className="enlace">{o.equipo.codigo}</Link> · {o.equipo.marca} {o.equipo.modelo}</Dato><Dato rotulo="Ubicación">{o.equipo.area.sede.nombre} / {o.equipo.area.nombre}</Dato><Dato rotulo="Técnico">{o.tecnico?.nombre ?? 'Sin asignar'}</Dato>
              <Dato rotulo="Tipo y prioridad"><span className="flex flex-wrap gap-1"><Insignia valor={o.tipo} /><Insignia valor={o.prioridad} /></span></Dato><Dato rotulo="Fecha límite">{fecha(o.fechaLimite)}</Dato><Dato rotulo="Creada">{fechaHora(o.creadaEn)}</Dato>
              {o.solicitud && <Dato rotulo="Reportada por">{o.solicitud.reportadaPor.nombre}</Dato>}{o.programacion && <Dato rotulo="Programación">{o.programacion.nombre}</Dato>}</dl>
          </Tarjeta>
          <Trabajo key={`t${o.permisos.editarTrabajo}`} o={o} ruta={ruta} />
          <Actividades o={o} ruta={ruta} />
          {o.checklist && <Checklist key={`c${o.permisos.editarTrabajo}`} o={o} ruta={ruta} />}
          <Repuestos o={o} ruta={ruta} />
          <Tarjeta titulo="Evidencias"><Fotos ruta={`${ruta}/evidencias`} fotos={o.evidencias} editable={o.permisos.editarTrabajo} vacio="No hay fotos de evidencia." /></Tarjeta>
        </div>
        <div className="min-w-0 space-y-4">
          <Tarjeta titulo="Costos"><dl className="space-y-1.5">{([['Mano de obra', o.costoManoObra], ['Repuestos', o.costoRepuestos], ['Total', o.costoTotal]] as const).map(([k, v]) => <div key={k} className="flex justify-between last:border-t last:border-borde last:pt-1.5 last:font-semibold"><dt>{k}</dt><dd className="tabular-nums">{dinero(v)}</dd></div>)}</dl></Tarjeta>
          <Tarjeta titulo="Recibido a satisfacción">{o.firma ? <><Imagen key={o.firma.id} id={o.firma.id} alt={`Firma de ${o.recibidoPor}`} className="h-24 w-full object-contain" /><p className="mt-1 border-t border-borde pt-1">{o.recibidoPor}</p></> : <p className="text-tinta-suave">Todavía no hay firma.</p>}</Tarjeta>
          <Tarjeta titulo="Historial"><ol className="space-y-3 border-l-2 border-borde pl-3">{o.historial.map((h) => <li key={h.id}><Insignia valor={h.hacia} /><p className="mt-0.5 text-xs text-tinta-suave">{fechaHora(h.creadoEn)} · {h.usuario?.nombre ?? 'Sistema'}</p>{h.comentario && <p>{h.comentario}</p>}</li>)}</ol></Tarjeta>
        </div>
      </div>
      {dialogo === 'asignar' ? <Asignar o={o} ruta={ruta} alCerrar={cerrar} /> : dialogo === 'editar' ? <Editar o={o} ruta={ruta} alCerrar={cerrar} /> : dialogo === 'firmar' ? <Firmar o={o} ruta={ruta} alCerrar={cerrar} /> : dialogo && <CambiarEstado o={o} hacia={dialogo} ruta={ruta} alCerrar={cerrar} />}
    </>
  );
}

interface Parte { o: OrdenDetalle; ruta: string }
function CambiarEstado({ o, hacia, ruta, alCerrar }: Parte & { hacia: EstadoOrden; alCerrar(): void }) {
  const obligatorio = ['CANCELADA', 'EN_ESPERA_REPUESTO'].includes(hacia) || o.estado === 'FINALIZADA' && hacia === 'EN_PROCESO';
  const f = useFormulario(z.object({ comentario: obligatorio ? z.string({ error: 'Explique el motivo' }).trim().min(1, 'Explique el motivo').max(500) : z.string().trim().max(500).optional() }), {});
  const { avisar } = useAvisos();
  return (
    <Modal titulo={accion(o, hacia)} alCerrar={alCerrar}>
      <form noValidate onSubmit={f.enviar(async (d) => { await api.crear(`${ruta}/estado`, { estado: hacia, ...d }); avisar(`Orden ${etiqueta(hacia).toLowerCase()}`); alCerrar(); })}>
        <p className="mb-3">La orden pasará de <strong>{etiqueta(o.estado)}</strong> a <strong>{etiqueta(hacia)}</strong>.{hacia === 'CANCELADA' && ' Este cambio no se puede deshacer.'}</p>
        <AreaTexto rotulo={obligatorio ? 'Motivo' : 'Comentario (opcional)'} required={obligatorio} maxLength={500} {...f.campo('comentario')} />
        <PieFormulario f={f} alCancelar={alCerrar} texto="Confirmar" />
      </form>
    </Modal>
  );
}
function Asignar({ o, ruta, alCerrar }: Parte & { alCerrar(): void }) {
  const f = useFormulario(asignarEsquema, {});
  const { avisar } = useAvisos();
  const tecnicos = useTecnicos().filter((t) => t.id !== o.tecnico?.id);
  return <Modal titulo={o.tecnico ? 'Reasignar orden' : 'Asignar técnico'} alCerrar={alCerrar}><form noValidate onSubmit={f.enviar(async (d) => { await api.crear(`${ruta}/asignar`, d); avisar('Orden asignada'); alCerrar(); })}>
    {o.tecnico && <p className="mb-3">Ahora la atiende {o.tecnico.nombre}.</p>}<Selector rotulo="Técnico" required opciones={tecnicos} ayuda={tecnicos.length ? undefined : 'No hay otro técnico activo.'} {...f.campo('tecnicoId')} /><PieFormulario f={f} alCancelar={alCerrar} texto="Asignar" /></form></Modal>;
}
function Editar({ o, ruta, alCerrar }: Parte & { alCerrar(): void }) {
  const f = useFormulario(ordenEditarEsquema, { titulo: o.titulo, descripcion: o.descripcion, prioridad: o.prioridad, fechaLimite: o.fechaLimite?.slice(0, 10) });
  return <Modal titulo={`Editar ${o.numero}`} alCerrar={alCerrar}><form noValidate className="space-y-4" onSubmit={f.enviar(async (d) => { await api.actualizar(ruta, d); alCerrar(); })}>
    <Entrada rotulo="Título" required maxLength={150} {...f.campo('titulo')} /><AreaTexto rotulo="Descripción" required maxLength={2000} {...f.campo('descripcion')} />
    <div className="grid grid-cols-2 gap-4"><Selector rotulo="Prioridad" vacio={null} opciones={PRIORIDADES} {...f.campo('prioridad')} /><Entrada rotulo="Fecha límite" type="date" {...f.campo('fechaLimite')} /></div><PieFormulario f={f} alCancelar={alCerrar} /></form></Modal>;
}
function Firmar({ o, ruta, alCerrar }: Parte & { alCerrar(): void }) {
  const f = useFormulario(firmaEsquema, { recibidoPor: o.recibidoPor ?? o.solicitud?.reportadaPor.nombre ?? o.equipo.responsable?.nombre });
  const { avisar } = useAvisos();
  return <Modal titulo="Firma de recibido" alCerrar={alCerrar}><form noValidate className="space-y-4" onSubmit={f.enviar(async (d) => { await api.crear(`${ruta}/firma`, d); avisar('Firma guardada'); alCerrar(); })}>
    <Entrada rotulo="Nombre de quien recibe" required maxLength={120} {...f.campo('recibidoPor')} /><Firma alCambiar={(v) => f.poner('imagen', v ?? undefined)} />{f.errores.imagen && <p className="text-xs text-red-700">Firme en el recuadro</p>}<PieFormulario f={f} alCancelar={alCerrar} texto="Guardar firma" /></form></Modal>;
}

function Trabajo({ o, ruta }: Parte) {
  const f = useFormulario(trabajoOrdenEsquema, { diagnostico: o.diagnostico, costoManoObra: o.costoManoObra });
  const { avisar } = useAvisos();
  if (!o.permisos.editarTrabajo) return <Tarjeta titulo="Diagnóstico"><p className="whitespace-pre-line">{o.diagnostico ?? <span className="text-tinta-suave">Sin diagnóstico.</span>}</p></Tarjeta>;
  return <Tarjeta titulo="Diagnóstico"><form noValidate className="space-y-3" onSubmit={f.enviar(async (d) => { await api.actualizar(`${ruta}/trabajo`, d); avisar('Diagnóstico guardado'); })}>
    <AreaTexto rotulo="Qué se encontró" required maxLength={2000} {...f.campo('diagnostico')} /><Entrada rotulo="Costo de mano de obra (COP)" type="number" min={0} className="max-w-xs" {...f.campo('costoManoObra')} />
    {f.general && <Alerta>{f.general}</Alerta>}<Boton type="submit" cargando={f.enviando}>Guardar diagnóstico</Boton></form></Tarjeta>;
}
function Actividades({ o, ruta }: Parte) {
  const f = useFormulario(actividadEsquema, { minutos: 30 });
  const { confirmar } = useAvisos();
  return <Tarjeta titulo="Actividades realizadas">
    {o.actividades.length ? <ul className="divide-y divide-slate-100">{o.actividades.map((a) => <li key={a.id} className="flex items-center justify-between gap-2 py-2"><span>{a.descripcion}<span className="block text-xs text-tinta-suave">{a.minutos} min · {a.usuario.nombre} · {fechaHora(a.creadoEn)}</span></span>
      {o.permisos.editarTrabajo && <BotonIcono icono={X} titulo={`Quitar ${a.descripcion}`} onClick={() => confirmar({ titulo: 'Quitar actividad', texto: a.descripcion, boton: 'Quitar', accion: async () => { await api.eliminar(`${ruta}/actividades/${a.id}`); await refrescar(); } })} />}</li>)}</ul> : <p className="text-tinta-suave">No hay actividades registradas.</p>}
    {o.permisos.editarTrabajo && <form noValidate className="mt-3 flex flex-wrap items-start gap-3" onSubmit={f.enviar(async (d) => { await api.crear(`${ruta}/actividades`, d); f.poner('descripcion', ''); })}>
      <Entrada rotulo="Actividad" maxLength={500} className="min-w-52 flex-1" {...f.campo('descripcion')} /><Entrada rotulo="Minutos" type="number" min={0} max={1440} className="w-24" {...f.campo('minutos')} /><Boton type="submit" variante="secundario" cargando={f.enviando} className="mt-6">Agregar</Boton>
      {f.general && <div className="w-full"><Alerta>{f.general}</Alerta></div>}</form>}
  </Tarjeta>;
}
function Checklist({ o, ruta }: Parte) {
  const [items, setItems] = useState<ItemRespondido[]>(o.checklist!.items);
  const f = useFormulario(respuestasChecklistEsquema, {});
  const { avisar } = useAvisos();
  const editable = o.permisos.editarTrabajo;
  const cambiar = (id: number, c: Partial<ItemRespondido>) => { const n = items.map((i) => (i.itemId === id ? { ...i, ...c } : i)); setItems(n); f.poner('respuestas', n.map(({ itemId, cumple, observacion }) => ({ itemId, cumple, observacion }))); };
  const lista = editable ? items : o.checklist!.items;
  return <Tarjeta titulo={`Lista de chequeo: ${o.checklist!.nombre}`}><form noValidate onSubmit={f.enviar(async (d) => { await api.actualizar(`${ruta}/checklist`, d); avisar('Lista guardada'); })}>
    <ul className="divide-y divide-slate-100">{lista.map((i) => <li key={i.itemId} className="py-2"><fieldset disabled={!editable} className="flex flex-wrap items-center gap-x-4 gap-y-1"><legend className="float-left min-w-52 flex-1">{i.texto}{i.obligatorio && <span className="text-red-700" title="Obligatorio"> *</span>}</legend>
      {([[true, 'Cumple'], [false, 'No cumple']] as const).map(([v, t]) => <label key={t} className="flex items-center gap-1.5"><input type="radio" name={`i${i.itemId}`} className="accent-marca-700" checked={i.cumple === v} onChange={() => cambiar(i.itemId, { cumple: v })} />{t}</label>)}
      {(editable || i.observacion) && <input className="control sm:w-56" aria-label={`Observación de ${i.texto}`} placeholder="Observación" maxLength={300} value={i.observacion ?? ''} onChange={(e) => cambiar(i.itemId, { observacion: e.target.value })} />}</fieldset></li>)}</ul>
    {f.general && <div className="mt-3"><Alerta>{f.general}</Alerta></div>}
    {editable && <Boton type="submit" className="mt-3" cargando={f.enviando} disabled={!f.valores.respuestas}>Guardar lista</Boton>}</form></Tarjeta>;
}
function Repuestos({ o, ruta }: Parte) {
  const editable = o.permisos.editarTrabajo;
  const q = useQuery({ queryKey: ['repuestos', 'activos'], enabled: editable, queryFn: () => api.obtener<Pagina<Repuesto>>('/api/repuestos?activos=true&porPagina=100') });
  const f = useFormulario(usoRepuestoEsquema, { cantidad: 1 });
  const { confirmar, avisar } = useAvisos();
  return <Tarjeta titulo="Repuestos usados">
    {o.repuestos.length ? <ul className="divide-y divide-slate-100">{o.repuestos.map((r) => <li key={r.repuestoId} className="flex items-center justify-between gap-2 py-2"><span>{r.nombre}<span className="block text-xs text-tinta-suave">{r.codigo} · {r.cantidad} {r.unidad}{r.cantidad > 1 && (r.unidad.endsWith('d') ? 'es' : 's')}</span></span><span className="flex items-center gap-1 tabular-nums">{dinero(r.costo)}
      {editable && <BotonIcono icono={Undo2} titulo={`Devolver una unidad de ${r.nombre}`} onClick={() => confirmar({ titulo: 'Devolver repuesto', texto: `Una unidad de ${r.nombre} volverá al inventario.`, boton: 'Devolver', accion: async () => { await api.crear(`${ruta}/repuestos/devolver`, { repuestoId: r.repuestoId, cantidad: 1 }); await refrescar(); } })} />}</span></li>)}</ul> : <p className="text-tinta-suave">No se han usado repuestos.</p>}
    {editable && <form noValidate className="mt-3 flex flex-wrap items-start gap-3" onSubmit={f.enviar(async (d) => { await api.crear(`${ruta}/repuestos`, d); avisar('Repuesto descontado del inventario'); f.poner('repuestoId', ''); f.poner('cantidad', 1); })}>
      <Selector rotulo="Repuesto" className="min-w-52 flex-1" opciones={(q.data?.datos ?? []).map((r) => ({ id: r.id, nombre: `${r.nombre} (hay ${r.existencias})` }))} {...f.campo('repuestoId')} /><Entrada rotulo="Cantidad" type="number" min={1} className="w-24" {...f.campo('cantidad')} /><Boton type="submit" variante="secundario" cargando={f.enviando} className="mt-6">Usar</Boton>
      {f.general && <div className="w-full"><Alerta>{f.general}</Alerta></div>}</form>}
  </Tarjeta>;
}
