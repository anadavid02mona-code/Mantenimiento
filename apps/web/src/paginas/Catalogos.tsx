import { areaEsquema, sedeEsquema, tipoEquipoEsquema, type Area, type Sede, type TipoEquipo } from '@mantenimiento/shared';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Boton, BotonIcono, Casilla, Consulta, Encabezado, Entrada, Insignia, Modal, PieFormulario, Selector, Tarjeta, Vacio, useAvisos } from '../componentes/ui';
import { api, refrescar } from '../lib/api';
import { useFormulario } from '../lib/ganchos';

type Entidad = 'sedes' | 'areas' | 'tipos-equipo';
interface Fila { id: number; nombre: string; activo?: boolean }
const NOMBRES: Record<Entidad, [string, string]> = { sedes: ['Sedes', 'sede'], areas: ['Áreas', 'área'], 'tipos-equipo': ['Tipos de equipo', 'tipo de equipo'] };
const CLAVE = { sedes: 'sedes', areas: 'areas', 'tipos-equipo': 'tipos' };

export function Catalogos() {
  const [d, setD] = useState<{ e: Entidad; fila?: Fila } | null>(null);
  const abrir = (e: Entidad) => (fila?: Fila) => setD({ e, fila });
  return <>
    <Encabezado titulo="Sedes y áreas" detalle="Ubicaciones y tipos de equipo del inventario" />
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <Lista<Sede> e="sedes" alAbrir={abrir('sedes')} detalle={(s) => `${s.ciudad} · ${s._count.areas} áreas`} /><Lista<Area> e="areas" alAbrir={abrir('areas')} detalle={(a) => `${a.sede.nombre} · ${a._count.equipos} equipos`} /><Lista<TipoEquipo> e="tipos-equipo" alAbrir={abrir('tipos-equipo')} detalle={(t) => `${t._count.equipos} equipos`} />
    </div>
    {d && <Formulario {...d} alCerrar={() => setD(null)} />}
  </>;
}
function Lista<T extends Fila>({ e, detalle, alAbrir }: { e: Entidad; detalle(f: T): ReactNode; alAbrir(f?: Fila): void }) {
  const q = useQuery({ queryKey: [CLAVE[e]], queryFn: () => api.obtener<T[]>(`/api/${e}`) });
  const { confirmar } = useAvisos();
  return <Tarjeta titulo={NOMBRES[e][0]} accion={<Boton variante="texto" icono={Plus} onClick={() => alAbrir()}>Agregar</Boton>}><Consulta q={q}>{(l) => (l.length ? <ul className="divide-y divide-slate-100">{l.map((f) => <li key={f.id} className="flex items-center justify-between gap-2 py-1.5"><span>{f.nombre} {f.activo === false && <Insignia valor="CANCELADA" texto="Inactiva" />}<span className="block text-xs text-tinta-suave">{detalle(f)}</span></span>
    <span className="flex"><BotonIcono icono={Pencil} titulo={`Editar ${f.nombre}`} onClick={() => alAbrir(f)} /><BotonIcono icono={Trash2} titulo={`Eliminar ${f.nombre}`} onClick={() => confirmar({ titulo: `Eliminar ${f.nombre}`, texto: 'Solo se puede eliminar si nada lo está usando.', boton: 'Eliminar', accion: async () => { await api.eliminar(`/api/${e}/${f.id}`); await refrescar(); } })} /></span></li>)}</ul> : <Vacio texto="No hay registros." />)}</Consulta></Tarjeta>;
}
function Formulario({ e, fila, alCerrar }: { e: Entidad; fila?: Fila; alCerrar(): void }) {
  const f = useFormulario({ sedes: sedeEsquema, areas: areaEsquema, 'tipos-equipo': tipoEquipoEsquema }[e], fila ? { ...fila } : { activo: true });
  const sedes = useQuery({ queryKey: ['sedes'], queryFn: () => api.obtener<Sede[]>('/api/sedes') });
  const { avisar } = useAvisos();
  return <Modal titulo={`${fila ? 'Editar' : 'Agregar'} ${NOMBRES[e][1]}`} alCerrar={alCerrar}><form noValidate className="space-y-4" onSubmit={f.enviar(async (d) => { if (fila) await api.actualizar(`/api/${e}/${fila.id}`, d); else await api.crear(`/api/${e}`, d); avisar('Cambios guardados'); alCerrar(); })}>
    <Entrada rotulo="Nombre" required maxLength={100} {...f.campo('nombre')} />{e === 'sedes' && <><Entrada rotulo="Ciudad" required maxLength={80} {...f.campo('ciudad')} /><Entrada rotulo="Dirección" maxLength={200} {...f.campo('direccion')} /></>}{e === 'areas' && <Selector rotulo="Sede" required opciones={sedes.data ?? []} {...f.campo('sedeId')} />}
    {e !== 'tipos-equipo' && <Casilla rotulo="Activa" checked={Boolean(f.valores.activo)} onChange={(v) => f.poner('activo', v)} />}<PieFormulario f={f} alCancelar={alCerrar} /></form></Modal>;
}
