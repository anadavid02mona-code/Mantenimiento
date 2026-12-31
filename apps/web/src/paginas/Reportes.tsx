import { ESTADOS_EQUIPO, ESTADOS_ORDEN, TIPOS_ORDEN, consulta, gestiona, type Sede } from '@mantenimiento/shared';
import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Alerta, Boton, Encabezado, Entrada, Selector, Tarjeta } from '../componentes/ui';
import { api, descargar, mensajeDe } from '../lib/api';
import { hoy } from '../lib/formato';
import { useSesion } from '../lib/sesion';
import { useTecnicos } from './Ordenes';

export function Reportes() {
  const gestor = gestiona(useSesion().usuario.rol);
  const [o, setO] = useState<Record<string, string>>({});
  const [e, setE] = useState<Record<string, string>>({});
  const sedes = useQuery({ queryKey: ['sedes'], queryFn: () => api.obtener<Sede[]>('/api/sedes') }).data ?? [];
  const tecnicos = useTecnicos(gestor);
  const de = (v: Record<string, string>, set: (x: Record<string, string>) => void) => (k: string) => ({ value: v[k] ?? '', onChange: (x: { target: { value: string } }) => set({ ...v, [k]: x.target.value }) });
  const co = de(o, setO), ce = de(e, setE);
  return <>
    <Encabezado titulo="Reportes" detalle={gestor ? 'Descargue la información en PDF o Excel' : 'Las órdenes incluidas son las asignadas a usted'} />
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Reporte titulo="Órdenes" ruta="ordenes" filtros={o}><Entrada rotulo="Creadas desde" type="date" max={o.hasta || hoy()} {...co('desde')} /><Entrada rotulo="Creadas hasta" type="date" min={o.desde} {...co('hasta')} /><Selector rotulo="Estado" vacio="Todos" opciones={ESTADOS_ORDEN} {...co('estado')} /><Selector rotulo="Tipo" vacio="Todos" opciones={TIPOS_ORDEN} {...co('tipo')} /><Selector rotulo="Sede" vacio="Todas" opciones={sedes} {...co('sedeId')} />{gestor && <Selector rotulo="Técnico" vacio="Todos" opciones={tecnicos} {...co('tecnicoId')} />}</Reporte>
      <Reporte titulo="Inventario de equipos" ruta="equipos" filtros={e}><Selector rotulo="Sede" vacio="Todas" opciones={sedes} {...ce('sedeId')} /><Selector rotulo="Estado" vacio="Todos" opciones={ESTADOS_EQUIPO} {...ce('estado')} /></Reporte>
      {gestor && <Reporte titulo="Existencias de repuestos" ruta="repuestos" filtros={{}}><p className="col-span-2 text-tinta-suave">Incluye el valor del inventario y las alertas por existencias bajas.</p></Reporte>}
    </div>
  </>;
}
function Reporte({ titulo, ruta, filtros, children }: { titulo: string; ruta: string; filtros: Record<string, string>; children: ReactNode }) {
  const [bajando, setBajando] = useState('');
  const [error, setError] = useState('');
  const bajar = async (formato: 'pdf' | 'xlsx') => { setBajando(formato); setError(''); try { await descargar(`/api/reportes/${ruta}${consulta({ ...filtros, formato })}`, `${ruta}-${hoy()}.${formato}`); } catch (e) { setError(mensajeDe(e)); } setBajando(''); };
  return <Tarjeta titulo={titulo}><div className="grid grid-cols-2 gap-3">{children}</div>{error && <div className="mt-3"><Alerta>{error}</Alerta></div>}<div className="mt-4 flex gap-2"><Boton icono={FileText} cargando={bajando === 'pdf'} disabled={!!bajando} onClick={() => void bajar('pdf')}>PDF</Boton><Boton variante="secundario" icono={FileSpreadsheet} cargando={bajando === 'xlsx'} disabled={!!bajando} onClick={() => void bajar('xlsx')}>Excel</Boton></div></Tarjeta>;
}
