import { UNIDADES_FRECUENCIA, aISO, consulta, gestiona, deISO, etiqueta, programacionEditarEsquema, programacionEsquema, sumarDias, type Area, type Pagina, type Plantilla, type Programacion, type Sede } from '@mantenimiento/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight, List, Pencil, Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { BuscadorEquipo } from '../componentes/BuscadorEquipo';
import { AreaTexto, Boton, BotonIcono, Buscador, Casilla, Consulta, Encabezado, Entrada, Modal, PieFormulario, Selector, Tabla, useAvisos } from '../componentes/ui';
import { api, mensajeDe, refrescar } from '../lib/api';
import { fecha, hoy } from '../lib/formato';
import { useFiltros, useFormulario } from '../lib/ganchos';
import { useSesion } from '../lib/sesion';
import { useTecnicos } from './Ordenes';

const cada = (p: Programacion) => `Cada ${p.frecuenciaValor === 1 ? ({ DIAS: 'día', SEMANAS: 'semana', MESES: 'mes', ANIOS: 'año' })[p.frecuenciaUnidad] : `${p.frecuenciaValor} ${etiqueta(p.frecuenciaUnidad)}`}`;

export function Preventivos() {
  const gestor = gestiona(useSesion().usuario.rol);
  const { filtros: { vista, mes, ...filtros }, poner } = useFiltros();
  const [editar, setEditar] = useState<Programacion | 'nueva' | null>(null);
  const [generando, setGenerando] = useState(false);
  const { avisar } = useAvisos();
  const calendario = vista === 'calendario';
  const generar = async () => { setGenerando(true); try { const { generadas: n } = await api.crear<{ generadas: number }>('/api/programaciones/generar'); avisar(n ? `Órdenes generadas: ${n}` : 'No hay órdenes pendientes por generar'); await refrescar(); } catch (e) { avisar(mensajeDe(e)); } setGenerando(false); };
  return (
    <>
      <Encabezado titulo="Mantenimiento preventivo" detalle="Las órdenes se generan solas antes de cada fecha">
        <Boton variante="secundario" icono={calendario ? List : CalendarDays} onClick={() => poner({ vista: calendario ? '' : 'calendario', mes: '' })}>{calendario ? 'Ver lista' : 'Ver calendario'}</Boton>
        {gestor && <><Boton variante="secundario" icono={RefreshCw} cargando={generando} onClick={() => void generar()}>Generar ahora</Boton><Boton icono={Plus} onClick={() => setEditar('nueva')}>Programar</Boton></>}
      </Encabezado>
      {calendario ? <Calendario mes={mes ?? hoy().slice(0, 7)} alCambiar={(m) => poner({ mes: m })} /> : <Lista filtros={filtros} poner={poner} gestor={gestor} alEditar={setEditar} />}
      {editar && <Formulario p={editar === 'nueva' ? undefined : editar} alCerrar={() => setEditar(null)} />}
    </>
  );
}
function Lista({ filtros, poner, gestor, alEditar }: { filtros: Record<string, string | undefined>; poner(c: Record<string, string | number>): void; gestor: boolean; alEditar(p: Programacion): void }) {
  const f = { activas: 'true', ...filtros };
  const q = useQuery({ queryKey: ['programaciones', f], queryFn: () => api.obtener<Pagina<Programacion>>(`/api/programaciones${consulta(f)}`), placeholderData: keepPreviousData });
  return <>
    <div className="mb-3 flex flex-wrap items-end gap-3"><Buscador valor={filtros.buscar} alCambiar={(buscar) => poner({ buscar })} texto="Nombre o equipo" /><Selector rotulo="Mostrar" vacio={null} opciones={[{ id: 'true', nombre: 'Activas' }, { id: 'false', nombre: 'Inactivas' }]} value={f.activas} onChange={(e) => poner({ activas: e.target.value })} /></div>
    <Tabla q={q} vacio="No hay mantenimientos programados." alPaginar={(pagina) => poner({ pagina })} columnas={[
      { titulo: 'Equipo', ver: (p) => <><Link to={`/equipos/${p.equipo.id}`} className="enlace">{p.equipo.codigo}</Link><span className="block text-xs text-tinta-suave">{p.equipo.area.sede.nombre} / {p.equipo.area.nombre}</span></> }, { titulo: 'Mantenimiento', ver: (p) => p.nombre }, { titulo: 'Frecuencia', ver: cada },
      { titulo: 'Próxima fecha', ver: (p) => <span className="whitespace-nowrap">{fecha(p.proximaFecha)}</span> }, { titulo: 'Técnico', ver: (p) => p.tecnico?.nombre ?? '—' }, ...(gestor ? [{ titulo: 'Editar', ver: (p: Programacion) => <BotonIcono icono={Pencil} titulo={`Editar ${p.nombre} de ${p.equipo.codigo}`} onClick={() => alEditar(p)} /> }] : []),
    ]} />
  </>;
}
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
function Calendario({ mes, alCambiar }: { mes: string; alCambiar(m: string): void }) {
  const primero = deISO(`${mes}-01`);
  const mover = (n: number) => alCambiar(aISO(new Date(Date.UTC(primero.getUTCFullYear(), primero.getUTCMonth() + n, 1))).slice(0, 7));
  const ultimo = new Date(Date.UTC(primero.getUTCFullYear(), primero.getUTCMonth() + 1, 0));
  const inicio = sumarDias(primero, -((primero.getUTCDay() + 6) % 7));
  const celdas = Array.from({ length: Math.ceil((((primero.getUTCDay() + 6) % 7) + ultimo.getUTCDate()) / 7) * 7 }, (_, i) => aISO(sumarDias(inicio, i)));
  const q = useQuery({ queryKey: ['programaciones', 'calendario', mes], queryFn: () => api.obtener<Pagina<Programacion>>(`/api/programaciones${consulta({ desde: aISO(primero), hasta: aISO(ultimo), activas: true, porPagina: 100 })}`), placeholderData: keepPreviousData });
  return <section className="tarjeta p-3">
    <div className="mb-3 flex items-center justify-center gap-3"><BotonIcono icono={ChevronLeft} titulo="Mes anterior" onClick={() => mover(-1)} /><h2 className="min-w-40 text-center first-letter:uppercase" aria-live="polite">{primero.toLocaleDateString('es-CO', { timeZone: 'UTC', month: 'long', year: 'numeric' })}</h2><BotonIcono icono={ChevronRight} titulo="Mes siguiente" onClick={() => mover(1)} /></div>
    <Consulta q={q}>{(d) => <><div className="grid grid-cols-7 gap-px overflow-hidden rounded border border-borde bg-borde">
      {DIAS.map((x) => <div key={x} className="bg-slate-50 py-1.5 text-center text-xs font-semibold text-tinta-suave">{x}</div>)}
      {celdas.map((c) => { const delDia = d.datos.filter((p) => p.proximaFecha.startsWith(c)); return <div key={c} className={`min-h-20 min-w-0 p-1 ${c.startsWith(mes) ? 'bg-white' : 'bg-slate-50 text-tinta-suave'}`}>
        <span className={`inline-flex h-6 min-w-6 items-center justify-center text-xs ${c === hoy() ? 'rounded-full bg-marca-700 font-semibold text-white' : ''}`}>{Number(c.slice(8))}</span>
        {delDia.map((p) => <Link key={p.id} to={`/equipos/${p.equipo.id}`} title={`${p.nombre}, ${p.tecnico?.nombre ?? 'sin técnico'}`} className="mt-0.5 block truncate rounded bg-marca-50 px-1 py-0.5 text-xs text-marca-800 hover:underline">{p.equipo.codigo}</Link>)}</div>; })}
    </div>{!d.total && <p className="p-3 text-center text-tinta-suave">No hay mantenimientos programados este mes.</p>}{d.total > d.datos.length && <p className="p-2 text-xs text-tinta-suave">Se muestran los primeros {d.datos.length} de {d.total}.</p>}</>}</Consulta>
  </section>;
}
function Formulario({ p, alCerrar }: { p?: Programacion; alCerrar(): void }) {
  const f = useFormulario(p ? programacionEditarEsquema : programacionEsquema, p ? { ...p, proximaFecha: p.proximaFecha.slice(0, 10) } : { alcance: 'EQUIPO', frecuenciaValor: 6, frecuenciaUnidad: 'MESES', anticipacionDias: 7, nombre: 'Mantenimiento preventivo' });
  const { avisar } = useAvisos();
  const plantillas = useQuery({ queryKey: ['checklists'], queryFn: () => api.obtener<Plantilla[]>('/api/checklists') });
  const sedes = useQuery({ queryKey: ['sedes'], queryFn: () => api.obtener<Sede[]>('/api/sedes') });
  const areas = useQuery({ queryKey: ['areas'], queryFn: () => api.obtener<Area[]>('/api/areas') });
  const tecnicos = useTecnicos();
  const alcance = f.valores.alcance;
  return <Modal titulo={p ? `Editar programación de ${p.equipo.codigo}` : 'Programar mantenimiento'} alCerrar={alCerrar} ancho="max-w-2xl"><form noValidate onSubmit={f.enviar(async (d) => {
    if (p) { await api.actualizar(`/api/programaciones/${p.id}`, d); avisar('Programación guardada'); } else { const r = await api.crear<{ creadas: number }>('/api/programaciones', d); avisar(r.creadas === 1 ? 'Equipo programado' : `${r.creadas} equipos programados`); }
    alCerrar();
  })}>
    <div className="grid gap-4 sm:grid-cols-2">
      {!p && <><Selector rotulo="Aplicar a" vacio={null} opciones={[{ id: 'EQUIPO', nombre: 'Un equipo' }, { id: 'AREA', nombre: 'Todos los equipos de un área' }, { id: 'SEDE', nombre: 'Todos los equipos de una sede' }]} {...f.campo('alcance')} />
        {alcance === 'EQUIPO' ? <BuscadorEquipo alElegir={(v) => f.poner('equipoId', v || null)} error={f.errores.equipoId} /> : alcance === 'AREA' ? <Selector rotulo="Área" required opciones={(areas.data ?? []).map((a) => ({ id: a.id, nombre: `${a.sede.nombre} / ${a.nombre}` }))} {...f.campo('areaId')} /> : <Selector rotulo="Sede" required opciones={sedes.data ?? []} {...f.campo('sedeId')} />}</>}
      <Entrada rotulo="Nombre" required maxLength={150} className="sm:col-span-2" {...f.campo('nombre')} /><AreaTexto rotulo="Descripción" required maxLength={1000} className="sm:col-span-2" {...f.campo('descripcion')} />
      <div className="grid grid-cols-2 gap-3"><Entrada rotulo="Repetir cada" type="number" min={1} max={365} {...f.campo('frecuenciaValor')} /><Selector rotulo="Unidad" vacio={null} opciones={UNIDADES_FRECUENCIA} {...f.campo('frecuenciaUnidad')} /></div>
      <Entrada rotulo={p ? 'Próxima fecha' : 'Primera fecha'} required type="date" min={hoy()} {...f.campo('proximaFecha')} /><Selector rotulo="Técnico" vacio="Sin asignar" opciones={tecnicos} {...f.campo('tecnicoId')} />
      <Entrada rotulo="Generar la orden con anticipación de (días)" type="number" min={0} max={60} {...f.campo('anticipacionDias')} /><Selector rotulo="Lista de chequeo" vacio="Según el tipo de equipo" className="sm:col-span-2" opciones={(plantillas.data ?? []).filter((x) => x.activo || x.id === p?.plantillaId)} {...f.campo('plantillaId')} />
      {p && <Casilla rotulo="Programación activa" checked={Boolean(f.valores.activa)} onChange={(v) => f.poner('activa', v)} />}
    </div><PieFormulario f={f} alCancelar={alCerrar} /></form></Modal>;
}
