import { plantillaEsquema, type Plantilla, type TipoEquipo } from '@mantenimiento/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Alerta, Boton, BotonIcono, Casilla, Consulta, Encabezado, Entrada, Insignia, Modal, PieFormulario, Selector, Tarjeta, Vacio, useAvisos } from '../componentes/ui';
import { api } from '../lib/api';
import { useFormulario } from '../lib/ganchos';

export function Checklists() {
  const [editar, setEditar] = useState<Plantilla | 'nueva' | null>(null);
  const q = useQuery({ queryKey: ['checklists'], queryFn: () => api.obtener<Plantilla[]>('/api/checklists') });
  return <>
    <Encabezado titulo="Listas de chequeo" detalle="Puntos que se revisan según el tipo de equipo"><Boton icono={Plus} onClick={() => setEditar('nueva')}>Nueva lista</Boton></Encabezado>
    <Consulta q={q}>{(l) => (l.length ? <div className="grid items-start gap-4 md:grid-cols-2">{l.map((p) => <Tarjeta key={p.id} titulo={p.nombre} accion={<BotonIcono icono={Pencil} titulo={`Editar ${p.nombre}`} onClick={() => setEditar(p)} />}>
      <p className="mb-2 flex items-center gap-2 text-tinta-suave">{p.tipoEquipo.nombre}{!p.activo && <Insignia valor="CANCELADA" texto="Inactiva" />}</p><ol className="list-inside list-decimal space-y-1">{p.items.map((i) => <li key={i.id}>{i.texto}{!i.obligatorio && <span className="text-tinta-suave"> (opcional)</span>}</li>)}</ol></Tarjeta>)}</div> : <Vacio texto="Todavía no hay listas de chequeo." />)}</Consulta>
    {editar && <Formulario p={editar === 'nueva' ? undefined : editar} alCerrar={() => setEditar(null)} />}
  </>;
}
interface Item { clave: number; id?: number; texto: string; obligatorio: boolean }
let siguiente = 0;
function Formulario({ p, alCerrar }: { p?: Plantilla; alCerrar(): void }) {
  const [items, setItems] = useState<Item[]>(() => (p?.items ?? [{ texto: '', obligatorio: true }]).map((i) => ({ ...i, clave: siguiente++ })));
  const f = useFormulario(plantillaEsquema, { nombre: p?.nombre, tipoEquipoId: p?.tipoEquipoId, activo: p?.activo ?? true, items });
  const { avisar } = useAvisos();
  const tipos = useQuery({ queryKey: ['tipos'], queryFn: () => api.obtener<TipoEquipo[]>('/api/tipos-equipo') });
  const poner = (n: Item[]) => { setItems(n); f.poner('items', n); };
  const mover = (i: number, d: number) => { const n = [...items]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x!); poner(n); };
  return <Modal titulo={p ? 'Editar lista de chequeo' : 'Nueva lista de chequeo'} alCerrar={alCerrar} ancho="max-w-2xl"><form noValidate onSubmit={f.enviar(async (d) => { if (p) await api.actualizar(`/api/checklists/${p.id}`, d); else await api.crear('/api/checklists', d); avisar('Lista guardada'); alCerrar(); })}>
    <div className="grid gap-4 sm:grid-cols-2"><Entrada rotulo="Nombre" required maxLength={120} {...f.campo('nombre')} /><Selector rotulo="Tipo de equipo" required opciones={tipos.data ?? []} {...f.campo('tipoEquipoId')} /></div>
    <h2 className="mb-2 mt-4">Puntos por revisar</h2>
    <ul className="space-y-2">{items.map((x, i) => <li key={x.clave} className="flex flex-wrap items-center gap-2"><div className="min-w-48 flex-1"><input className="control" aria-label={`Punto ${i + 1}`} aria-invalid={!!f.errores[`items.${i}.texto`]} maxLength={200} value={x.texto} onChange={(e) => poner(items.map((y) => (y === x ? { ...y, texto: e.target.value } : y)))} /></div>
      <Casilla rotulo="Obligatorio" checked={x.obligatorio} onChange={(v) => poner(items.map((y) => (y === x ? { ...y, obligatorio: v } : y)))} />
      <span className="flex"><BotonIcono icono={ArrowUp} titulo={`Subir punto ${i + 1}`} disabled={!i} onClick={() => mover(i, -1)} /><BotonIcono icono={ArrowDown} titulo={`Bajar punto ${i + 1}`} disabled={i === items.length - 1} onClick={() => mover(i, 1)} /><BotonIcono icono={Trash2} titulo={`Quitar punto ${i + 1}`} disabled={items.length === 1} onClick={() => poner(items.filter((y) => y !== x))} /></span></li>)}</ul>
    {Object.keys(f.errores).some((k) => k.startsWith('items')) && <div className="mt-2"><Alerta>Cada punto debe tener al menos 3 caracteres.</Alerta></div>}
    <div className="mt-3 flex flex-wrap items-center gap-4"><Boton variante="secundario" icono={Plus} onClick={() => poner([...items, { clave: siguiente++, texto: '', obligatorio: true }])}>Agregar punto</Boton><Casilla rotulo="Lista activa" checked={Boolean(f.valores.activo)} onChange={(v) => f.poner('activo', v)} /></div>
    <PieFormulario f={f} alCancelar={alCerrar} /></form></Modal>;
}
