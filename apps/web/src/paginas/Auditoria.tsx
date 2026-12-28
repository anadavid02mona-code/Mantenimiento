import { consulta, type Pagina, type RegistroAuditoria } from '@mantenimiento/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Buscador, Encabezado, Entrada, Tabla } from '../componentes/ui';
import { api } from '../lib/api';
import { fechaHora } from '../lib/formato';
import { useFiltros } from '../lib/ganchos';

const frase = (s: string) => { const t = s.replaceAll('_', ' ').toLowerCase(); return t[0]!.toUpperCase() + t.slice(1); };
export function Auditoria() {
  const { filtros, poner } = useFiltros();
  const q = useQuery({ queryKey: ['auditoria', filtros], queryFn: () => api.obtener<Pagina<RegistroAuditoria>>(`/api/auditoria${consulta(filtros)}`), placeholderData: keepPreviousData });
  return <>
    <Encabezado titulo="Auditoría" detalle="Quién hizo cada cambio y cuándo" />
    <div className="mb-3 flex flex-wrap items-end gap-3"><Buscador valor={filtros.buscar} alCambiar={(buscar) => poner({ buscar })} texto="Persona o acción" /><Entrada rotulo="Desde" type="date" value={filtros.desde ?? ''} onChange={(e) => poner({ desde: e.target.value })} /><Entrada rotulo="Hasta" type="date" value={filtros.hasta ?? ''} onChange={(e) => poner({ hasta: e.target.value })} /></div>
    <Tabla q={q} vacio="No hay acciones registradas con estos filtros." alPaginar={(pagina) => poner({ pagina })} columnas={[
      { titulo: 'Fecha', ver: (r) => <span className="whitespace-nowrap">{fechaHora(r.creadaEn)}</span> }, { titulo: 'Persona', ver: (r) => r.usuario?.nombre ?? 'Sistema' }, { titulo: 'Acción', ver: (r) => frase(r.accion) }, { titulo: 'Registro', ver: (r) => `${frase(r.entidad)} ${r.entidadId ?? ''}` },
      { titulo: 'Detalle', ver: (r) => (r.detalle ? <details><summary className="enlace cursor-pointer">Ver</summary><pre className="max-w-md whitespace-pre-wrap break-words text-xs">{JSON.stringify(r.detalle, null, 2)}</pre></details> : '—') },
    ]} />
  </>;
}
