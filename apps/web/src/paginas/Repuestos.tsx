import { consulta, gestiona, movimientoEsquema, repuestoEsquema, type Movimiento, type Pagina, type Repuesto } from '@mantenimiento/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowLeftRight, History, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Boton, BotonIcono, Buscador, Casilla, Consulta, Encabezado, Entrada, Insignia, Modal, PieFormulario, Selector, Tabla, Vacio, useAvisos } from '../componentes/ui';
import { api } from '../lib/api';
import { dinero, fechaHora } from '../lib/formato';
import { useFiltros, useFormulario } from '../lib/ganchos';
import { useSesion } from '../lib/sesion';

export function Repuestos() {
  const gestor = gestiona(useSesion().usuario.rol);
  const { filtros, poner } = useFiltros();
  const [d, setD] = useState<{ modo: 'editar' | 'mover' | 'historial'; r?: Repuesto } | null>(null);
  const q = useQuery({ queryKey: ['repuestos', filtros], queryFn: () => api.obtener<Pagina<Repuesto>>(`/api/repuestos${consulta(filtros)}`), placeholderData: keepPreviousData });
  const cerrar = () => setD(null);
  return (
    <>
      <Encabezado titulo="Repuestos" detalle="Existencias del inventario">{gestor && <Boton icono={Plus} onClick={() => setD({ modo: 'editar' })}>Nuevo repuesto</Boton>}</Encabezado>
      <div className="mb-3 flex flex-wrap items-center gap-3"><Buscador valor={filtros.buscar} alCambiar={(buscar) => poner({ buscar })} texto="Código o nombre" /><Casilla rotulo="Solo existencias bajas" checked={filtros.bajos === 'true'} onChange={(v) => poner({ bajos: v ? 'true' : '' })} /></div>
      <Tabla q={q} vacio="No hay repuestos con estos filtros." alPaginar={(pagina) => poner({ pagina })} columnas={[
        { titulo: 'Código', ver: (r) => r.codigo }, { titulo: 'Repuesto', ver: (r) => <span className="flex flex-wrap items-center gap-2">{r.nombre}{!r.activo && <Insignia valor="CANCELADA" texto="Inactivo" />}{r.activo && r.existencias <= r.stockMinimo && <Insignia valor="ALTA" texto="Stock bajo" />}</span> },
        { titulo: 'Existencias', derecha: true, ver: (r) => r.existencias }, { titulo: 'Mínimo', derecha: true, ver: (r) => r.stockMinimo }, { titulo: 'Costo unitario', derecha: true, ver: (r) => dinero(r.costoUnitario) },
        ...(gestor ? [{ titulo: 'Acciones', ver: (r: Repuesto) => <span className="flex"><BotonIcono icono={ArrowLeftRight} titulo={`Entrada, salida o ajuste de ${r.nombre}`} onClick={() => setD({ modo: 'mover', r })} /><BotonIcono icono={History} titulo={`Movimientos de ${r.nombre}`} onClick={() => setD({ modo: 'historial', r })} /><BotonIcono icono={Pencil} titulo={`Editar ${r.nombre}`} onClick={() => setD({ modo: 'editar', r })} /></span> }] : []),
      ]} />
      {d?.modo === 'editar' && <Editar r={d.r} alCerrar={cerrar} />}{d?.modo === 'mover' && <Mover r={d.r!} alCerrar={cerrar} />}{d?.modo === 'historial' && <Historial r={d.r!} alCerrar={cerrar} />}
    </>
  );
}
function Editar({ r, alCerrar }: { r?: Repuesto; alCerrar(): void }) {
  const f = useFormulario(repuestoEsquema, r ? { ...r } : { unidad: 'unidad', stockMinimo: 1, costoUnitario: 0, activo: true });
  const { avisar } = useAvisos();
  return <Modal titulo={r ? `Editar ${r.nombre}` : 'Nuevo repuesto'} alCerrar={alCerrar}><form noValidate onSubmit={f.enviar(async (x) => { if (r) await api.actualizar(`/api/repuestos/${r.id}`, x); else await api.crear('/api/repuestos', x); avisar('Repuesto guardado'); alCerrar(); })}>
    <div className="grid gap-4 sm:grid-cols-2"><Entrada rotulo="Código" required maxLength={30} {...f.campo('codigo')} /><Entrada rotulo="Unidad" required maxLength={20} {...f.campo('unidad')} /><Entrada rotulo="Nombre" required maxLength={120} className="sm:col-span-2" {...f.campo('nombre')} /><Entrada rotulo="Existencias mínimas" type="number" min={0} {...f.campo('stockMinimo')} /><Entrada rotulo="Costo unitario (COP)" type="number" min={0} {...f.campo('costoUnitario')} />
      {r ? <Casilla rotulo="Activo" checked={Boolean(f.valores.activo)} onChange={(v) => f.poner('activo', v)} /> : <p className="text-xs text-tinta-suave sm:col-span-2">Las existencias empiezan en cero. Registre después una entrada.</p>}</div><PieFormulario f={f} alCancelar={alCerrar} /></form></Modal>;
}
function Mover({ r, alCerrar }: { r: Repuesto; alCerrar(): void }) {
  const f = useFormulario(movimientoEsquema, { tipo: 'ENTRADA' });
  const { avisar } = useAvisos();
  return <Modal titulo={`Movimiento de ${r.nombre}`} alCerrar={alCerrar}><form noValidate className="space-y-4" onSubmit={f.enviar(async (x) => { await api.crear(`/api/repuestos/${r.id}/movimientos`, x); avisar('Movimiento registrado'); alCerrar(); })}>
    <p>Existencias actuales: <strong>{r.existencias}</strong></p><Selector rotulo="Tipo" vacio={null} opciones={[{ id: 'ENTRADA', nombre: 'Entrada (compra o devolución)' }, { id: 'SALIDA', nombre: 'Salida sin orden' }, { id: 'AJUSTE', nombre: 'Ajuste por conteo físico' }]} {...f.campo('tipo')} />
    <Entrada rotulo={f.valores.tipo === 'AJUSTE' ? 'Existencias contadas' : 'Cantidad'} required type="number" min={0} {...f.campo('cantidad')} /><Entrada rotulo="Motivo" required maxLength={300} {...f.campo('motivo')} /><PieFormulario f={f} alCancelar={alCerrar} texto="Registrar" /></form></Modal>;
}
function Historial({ r, alCerrar }: { r: Repuesto; alCerrar(): void }) {
  const q = useQuery({ queryKey: ['movimientos', r.id], queryFn: () => api.obtener<Movimiento[]>(`/api/repuestos/${r.id}/movimientos`) });
  return <Modal titulo={`Movimientos de ${r.nombre}`} alCerrar={alCerrar} ancho="max-w-2xl"><Consulta q={q}>{(l) => (l.length ? <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">{l.map((m) => <li key={m.id} className="flex justify-between gap-3 py-2"><span><Insignia valor="CERRADA" texto={{ ENTRADA: 'Entrada', SALIDA: 'Salida', DEVOLUCION: 'Devolución', AJUSTE: 'Ajuste' }[m.tipo]} /> {m.ordenId ? <Link to={`/ordenes/${m.ordenId}`} className="enlace">{m.motivo}</Link> : m.motivo}<span className="block text-xs text-tinta-suave">{fechaHora(m.creadoEn)} · {m.usuario?.nombre ?? 'Sistema'}</span></span><span className="whitespace-nowrap text-right tabular-nums">{m.cantidad > 0 ? '+' : ''}{m.cantidad}<span className="block text-xs text-tinta-suave">Saldo {m.saldo}</span></span></li>)}</ul> : <Vacio texto="No hay movimientos." />)}</Consulta></Modal>;
}
