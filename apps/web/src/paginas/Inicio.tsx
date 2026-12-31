import { consulta, gestiona, etiqueta, ESTADOS_ORDEN, type Opcion, type Sede, type Tablero, type TableroPersonal, type TableroUsuario } from '@mantenimiento/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, MessageSquareWarning, Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Boton, Consulta, Encabezado, Entrada, Insignia, Selector, Tarjeta, Vacio } from '../componentes/ui';
import { api } from '../lib/api';
import { dinero, fecha, fechaHora, mes } from '../lib/formato';
import { useFiltros } from '../lib/ganchos';
import { useSesion } from '../lib/sesion';

const AZUL = '#2a78d6', NARANJA = '#eb6834', EJE = { fontSize: 12, fill: '#5b6673' };

export default function Inicio() {
  const { usuario } = useSesion();
  const { filtros, poner } = useFiltros();
  const gestor = gestiona(usuario.rol);
  const q = useQuery({ queryKey: ['tablero', filtros], queryFn: () => api.obtener<Tablero>(`/api/tablero${consulta(filtros)}`), placeholderData: keepPreviousData, refetchInterval: 60_000 });
  const sedes = useQuery({ queryKey: ['sedes'], queryFn: () => api.obtener<Sede[]>('/api/sedes'), enabled: gestor });
  const tecnicos = useQuery({ queryKey: ['tecnicos'], queryFn: () => api.obtener<Opcion[]>('/api/usuarios/opciones?rol=TECNICO'), enabled: gestor });
  return (
    <>
      <Encabezado titulo={`Hola, ${usuario.nombre.split(' ')[0]}`} detalle={{ ADMINISTRADOR: 'Estado general del mantenimiento', SUPERVISOR: 'Estado general del mantenimiento', TECNICO: 'Su trabajo asignado', USUARIO: 'Sus equipos y reportes de fallas' }[usuario.rol]}>
        {usuario.rol === 'USUARIO' && <Link to="/solicitudes?nueva=1" className="inline-flex min-h-9 items-center gap-2 rounded-md bg-marca-700 px-3 font-medium text-white hover:bg-marca-800"><Plus size={16} aria-hidden />Reportar falla</Link>}
      </Encabezado>
      <Consulta q={q}>{(d) => (d.rol === 'USUARIO' ? <DeUsuario d={d} /> : <>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <Entrada rotulo="Desde" type="date" value={d.periodo.desde} max={d.periodo.hasta} onChange={(e) => poner({ desde: e.target.value })} />
          <Entrada rotulo="Hasta" type="date" value={d.periodo.hasta} min={d.periodo.desde} onChange={(e) => poner({ hasta: e.target.value })} />
          {gestor && <><Selector rotulo="Sede" vacio="Todas" opciones={sedes.data ?? []} value={filtros.sedeId ?? ''} onChange={(e) => poner({ sedeId: e.target.value })} />
            <Selector rotulo="Técnico" vacio="Todos" opciones={tecnicos.data ?? []} value={filtros.tecnicoId ?? ''} onChange={(e) => poner({ tecnicoId: e.target.value })} /></>}
          {Object.keys(filtros).length > 0 && <Boton variante="texto" onClick={() => poner({ desde: '', hasta: '', sedeId: '', tecnicoId: '' })}>Quitar filtros</Boton>}
        </div>
        <div className={q.isPlaceholderData ? 'opacity-60' : ''}><DePersonal d={d} /></div>
      </>)}</Consulta>
    </>
  );
}

function Indicador({ rotulo, valor, detalle, a, alerta }: { rotulo: string; valor: ReactNode; detalle?: string; a?: string; alerta?: boolean }) {
  const c = <><p className="text-tinta-suave">{rotulo}</p><p className="mt-1 flex items-center gap-2 text-2xl font-semibold">{alerta && <AlertTriangle size={20} className="text-red-700" aria-label="Requiere atención" />}{valor}</p>{detalle && <p className="mt-0.5 text-xs text-tinta-suave">{detalle}</p>}</>;
  return a ? <Link to={a} className="tarjeta block p-4 hover:border-marca-500">{c}</Link> : <div className="tarjeta p-4">{c}</div>;
}

/** Gráfica con su tabla equivalente, para lectores de pantalla o para ver los valores exactos. */
function Grafica({ titulo, vacio, encabezados, filas, alto = 260, children }: { titulo: string; vacio: string; encabezados: string[]; filas: (string | number)[][]; alto?: number; children: ReactNode }) {
  const [tabla, setTabla] = useState(false);
  return (
    <Tarjeta titulo={titulo} accion={filas.length > 0 && <Boton variante="texto" aria-pressed={tabla} onClick={() => setTabla(!tabla)}>{tabla ? 'Ver gráfica' : 'Ver tabla'}</Boton>}>
      {!filas.length ? <Vacio texto={vacio} /> : tabla ? (
        <table className="w-full"><thead><tr className="border-b border-borde text-xs text-tinta-suave">{encabezados.map((e, i) => <th key={e} scope="col" className={`py-1.5 ${i ? 'text-right' : 'text-left'}`}>{e}</th>)}</tr></thead>
          <tbody>{filas.map((f) => <tr key={f[0]} className="border-b border-slate-100">{f.map((v, i) => <td key={i} className={`py-1.5 ${i ? 'text-right tabular-nums' : ''}`}>{v}</td>)}</tr>)}</tbody></table>
      ) : <div style={{ height: alto }} role="img" aria-label={`${titulo}. Use «Ver tabla» para leer los valores.`}><ResponsiveContainer>{children as React.ReactElement}</ResponsiveContainer></div>}
    </Tarjeta>
  );
}
/** Barras horizontales de una sola serie: el largo muestra la cantidad y el nombre va en el eje. */
const barras = (datos: { nombre: string; total: number }[]) => (
  <BarChart data={datos} layout="vertical" margin={{ left: 0, right: 32 }} barCategoryGap={6}>
    <XAxis type="number" hide /><YAxis type="category" dataKey="nombre" width={135} tick={EJE} axisLine={false} tickLine={false} />
    <Tooltip cursor={{ fill: '#eef2f6' }} formatter={(v) => [v, 'Cantidad']} />
    <Bar dataKey="total" fill={AZUL} radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}><LabelList dataKey="total" position="right" fill="#1b232b" fontSize={12} /></Bar>
  </BarChart>
);

function DePersonal({ d }: { d: TableroPersonal }) {
  const estados = ESTADOS_ORDEN.map((e) => ({ nombre: etiqueta(e), total: d.porEstado.find((x) => x.estado === e)?.total ?? 0 })).filter((x) => x.total);
  const fallas = d.masFallas.map((x) => ({ nombre: x.codigo, total: x.fallas }));
  const carga = (d.cargaPorTecnico ?? []).map((x) => ({ nombre: x.tecnico, total: x.abiertas }));
  const meses = d.porMes.map((x) => ({ ...x, mes: mes(x.mes) }));
  const alertas = d.vencidasLista.length + (d.stockBajo?.length ?? 0) + (d.solicitudesPendientes ?? 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {d.equipos && <><Indicador rotulo="Equipos" valor={d.equipos.total} a="/equipos" detalle="Sin contar los dados de baja" /><Indicador rotulo="Operativos" valor={d.equipos.operativos} a="/equipos?estado=OPERATIVO" />
          <Indicador rotulo="En mantenimiento" valor={d.equipos.enMantenimiento} a="/equipos?estado=EN_MANTENIMIENTO" /></>}
        <Indicador rotulo="Órdenes abiertas" valor={d.abiertas} a="/ordenes?abiertas=true" detalle="En este momento" />
        <Indicador rotulo="Órdenes vencidas" valor={d.vencidas} a="/ordenes?vencidas=true" alerta={d.vencidas > 0} detalle="En este momento" />
        <Indicador rotulo="Cumplimiento preventivo" valor={d.cumplimientoPreventivo === null ? '—' : `${d.cumplimientoPreventivo} %`} detalle={d.preventivos.programados ? `${d.preventivos.cumplidos} de ${d.preventivos.programados} a tiempo` : 'Sin preventivos en el periodo'} />
        <Indicador rotulo="Tiempo medio de reparación" valor={d.horasReparacion === null ? '—' : `${d.horasReparacion.toLocaleString('es-CO')} h`} detalle="Correctivos del periodo" />
        {d.costo !== undefined && <Indicador rotulo="Costo del periodo" valor={dinero(d.costo)} detalle="Mano de obra y repuestos" />}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Grafica titulo="Órdenes por estado" vacio="No hay órdenes creadas en el periodo." encabezados={['Estado', 'Órdenes']} filas={estados.map((x) => [x.nombre, x.total])}>{barras(estados)}</Grafica>
        <Grafica titulo="Preventivo y correctivo por mes" vacio="No hay órdenes creadas en el periodo." encabezados={['Mes', 'Preventivo', 'Correctivo']} filas={meses.map((x) => [x.mes, x.preventivo, x.correctivo])}>
          <BarChart data={meses} margin={{ left: -24, right: 4, top: 4 }} barGap={2}>
            <CartesianGrid vertical={false} stroke="#e6eaee" /><XAxis dataKey="mes" tick={EJE} axisLine={{ stroke: '#c5ccd4' }} tickLine={false} /><YAxis allowDecimals={false} tick={EJE} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: '#eef2f6' }} /><Legend itemSorter={null} iconType="square" iconSize={10} formatter={(v) => <span className="text-tinta">{v}</span>} />
            <Bar name="Preventivo" dataKey="preventivo" fill={AZUL} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} /><Bar name="Correctivo" dataKey="correctivo" fill={NARANJA} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
          </BarChart>
        </Grafica>
        <Grafica titulo="Equipos con más fallas" vacio="No hay correctivos en el periodo." encabezados={['Equipo', 'Fallas']} filas={d.masFallas.map((x) => [`${x.codigo} · ${x.equipo}`, x.fallas])}>{barras(fallas)}</Grafica>
        {d.cargaPorTecnico && <Grafica titulo="Órdenes abiertas por técnico" vacio="Ningún técnico tiene órdenes." encabezados={['Técnico', 'Abiertas', 'Terminadas en el periodo']} filas={d.cargaPorTecnico.map((x) => [x.tecnico, x.abiertas, x.terminadas])} alto={Math.max(110, carga.length * 34 + 20)}>{barras(carga)}</Grafica>}
        <Tarjeta titulo="Próximos mantenimientos" accion={<Link to="/preventivos" className="enlace">Ver todos</Link>}>
          {d.proximos.length ? <ul className="divide-y divide-slate-100">{d.proximos.map((p) => (
            <li key={p.id} className="flex justify-between gap-3 py-2"><span className="min-w-0"><Link to={`/equipos/${p.equipo.id}`} className="enlace">{p.equipo.codigo}</Link> · {p.nombre}<span className="block text-xs text-tinta-suave">{p.tecnico?.nombre ?? 'Sin técnico'}</span></span><span className="whitespace-nowrap">{fecha(p.proximaFecha)}</span></li>))}</ul> : <Vacio texto="No hay mantenimientos programados." />}
        </Tarjeta>
        <Tarjeta titulo="Alertas">
          {!alertas ? <p className="flex items-center gap-2 text-green-800"><CheckCircle2 size={18} aria-hidden />Todo está al día.</p> : <ul className="divide-y divide-slate-100">
            {!!d.solicitudesPendientes && <li className="flex items-center gap-2 py-2"><MessageSquareWarning size={16} className="text-amber-700" aria-hidden /><Link to="/solicitudes?estado=PENDIENTE" className="enlace">{d.solicitudesPendientes} {d.solicitudesPendientes === 1 ? 'solicitud' : 'solicitudes'} por atender</Link></li>}
            {d.vencidasLista.map((o) => <li key={o.id} className="flex justify-between gap-3 py-2"><span className="min-w-0"><Link to={`/ordenes/${o.id}`} className="enlace">{o.numero}</Link> · {o.equipo.codigo} · {o.titulo}</span><Insignia valor="VENCIDA" texto={`Venció ${fecha(o.fechaLimite)}`} /></li>)}
            {d.stockBajo?.map((r) => <li key={r.id} className="flex justify-between gap-3 py-2"><Link to="/repuestos?bajos=true" className="enlace">{r.nombre}</Link><Insignia valor="ALTA" texto={`Quedan ${r.existencias}, mínimo ${r.stockMinimo}`} /></li>)}
          </ul>}
        </Tarjeta>
      </div>
    </div>
  );
}

function DeUsuario({ d }: { d: TableroUsuario }) {
  const total = (e: string) => d.solicitudes.find((s) => s.estado === e)?.total ?? 0;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Indicador rotulo="Mis equipos" valor={d.equipos} a="/equipos" /><Indicador rotulo="En mantenimiento" valor={d.enMantenimiento} a="/equipos?estado=EN_MANTENIMIENTO" />
        <Indicador rotulo="Reportes por atender" valor={total('PENDIENTE')} a="/solicitudes?estado=PENDIENTE" /><Indicador rotulo="Reportes aceptados" valor={total('CONVERTIDA')} a="/solicitudes?estado=CONVERTIDA" />
      </div>
      <Tarjeta titulo="Mis últimos reportes" accion={<Link to="/solicitudes" className="enlace">Ver todos</Link>}>
        {d.recientes.length ? <ul className="divide-y divide-slate-100">{d.recientes.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span>{s.orden ? <Link to={`/ordenes/${s.orden.id}`} className="enlace">{s.titulo}</Link> : <span className="font-medium">{s.titulo}</span>}<span className="block text-xs text-tinta-suave">{s.equipo.codigo} · {fechaHora(s.creadaEn)}</span></span><Insignia valor={s.orden?.estado ?? s.estado} /></li>))}</ul>
          : <Vacio texto="No ha reportado fallas." />}
      </Tarjeta>
    </div>
  );
}
