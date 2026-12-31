import { ESTADOS_ORDEN, PRIORIDADES, TIPOS_ORDEN, consulta, gestiona, ordenEsquema, type Opcion, type OrdenDetalle, type OrdenResumen, type Pagina, type Plantilla } from '@mantenimiento/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { BuscadorEquipo } from '../componentes/BuscadorEquipo';
import { AreaTexto, Boton, Buscador, Casilla, Encabezado, Entrada, Insignia, Modal, PieFormulario, Selector, Tabla, useAvisos } from '../componentes/ui';
import { api } from '../lib/api';
import { fecha, hoy } from '../lib/formato';
import { useFiltros, useFormulario } from '../lib/ganchos';
import { useSesion } from '../lib/sesion';

export const useTecnicos = (activo = true) => useQuery({ queryKey: ['tecnicos'], queryFn: () => api.obtener<Opcion[]>('/api/usuarios/opciones?rol=TECNICO'), enabled: activo }).data ?? [];

export function Ordenes() {
  const { usuario } = useSesion();
  const { filtros, poner } = useFiltros();
  const [nueva, setNueva] = useState(false);
  const gestor = gestiona(usuario.rol);
  const tecnicos = useTecnicos(gestor);
  const q = useQuery({ queryKey: ['ordenes', filtros], queryFn: () => api.obtener<Pagina<OrdenResumen>>(`/api/ordenes${consulta(filtros)}`), placeholderData: keepPreviousData });
  return (
    <>
      <Encabezado titulo="Órdenes de trabajo" detalle={{ ADMINISTRADOR: 'Preventivas y correctivas', SUPERVISOR: 'Preventivas y correctivas', TECNICO: 'Órdenes asignadas a usted', USUARIO: 'Órdenes creadas a partir de sus reportes' }[usuario.rol]}>{gestor && <Boton icono={Plus} onClick={() => setNueva(true)}>Nueva orden</Boton>}</Encabezado>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <Buscador valor={filtros.buscar} alCambiar={(buscar) => poner({ buscar })} texto="Número, título o equipo" />
        <Selector rotulo="Estado" vacio="Todos" opciones={ESTADOS_ORDEN} value={filtros.estado ?? ''} onChange={(e) => poner({ estado: e.target.value })} />
        <Selector rotulo="Tipo" vacio="Todos" opciones={TIPOS_ORDEN} value={filtros.tipo ?? ''} onChange={(e) => poner({ tipo: e.target.value })} />
        <Selector rotulo="Prioridad" vacio="Todas" opciones={PRIORIDADES} value={filtros.prioridad ?? ''} onChange={(e) => poner({ prioridad: e.target.value })} />
        {gestor && <Selector rotulo="Técnico" vacio="Todos" opciones={tecnicos} value={filtros.tecnicoId ?? ''} onChange={(e) => poner({ tecnicoId: e.target.value })} />}
        <Casilla rotulo="Abiertas" checked={filtros.abiertas === 'true'} onChange={(v) => poner({ abiertas: v ? 'true' : '' })} /><Casilla rotulo="Vencidas" checked={filtros.vencidas === 'true'} onChange={(v) => poner({ vencidas: v ? 'true' : '' })} />
      </div>
      <Tabla q={q} vacio="No hay órdenes con estos filtros." alPaginar={(pagina) => poner({ pagina })} columnas={[
        { titulo: 'Orden', ver: (o) => <Link to={`/ordenes/${o.id}`} className="enlace whitespace-nowrap">{o.numero}</Link> },
        { titulo: 'Trabajo', ver: (o) => <>{o.titulo}<span className="block text-xs text-tinta-suave">{o.equipo.codigo} · {o.equipo.marca} {o.equipo.modelo} · {o.equipo.area.sede.nombre}</span></> },
        { titulo: 'Tipo', ver: (o) => <Insignia valor={o.tipo} /> }, { titulo: 'Prioridad', ver: (o) => <Insignia valor={o.prioridad} /> }, { titulo: 'Estado', ver: (o) => <Insignia valor={o.estado} /> },
        { titulo: 'Técnico', ver: (o) => o.tecnico?.nombre ?? '—' }, { titulo: 'Fecha límite', ver: (o) => <span className="flex flex-wrap items-center gap-1 whitespace-nowrap">{fecha(o.fechaLimite)}{o.vencida && <Insignia valor="VENCIDA" texto="Vencida" />}</span> },
      ]} />
      {nueva && <NuevaOrden alCerrar={() => setNueva(false)} />}
    </>
  );
}

function NuevaOrden({ alCerrar }: { alCerrar(): void }) {
  const ir = useNavigate();
  const { avisar } = useAvisos();
  const f = useFormulario(ordenEsquema, { tipo: 'CORRECTIVO', prioridad: 'MEDIA' });
  const plantillas = useQuery({ queryKey: ['checklists'], queryFn: () => api.obtener<Plantilla[]>('/api/checklists') });
  return (
    <Modal titulo="Nueva orden" alCerrar={alCerrar} ancho="max-w-2xl">
      <form noValidate onSubmit={f.enviar(async (d) => { const o = await api.crear<OrdenDetalle>('/api/ordenes', d); avisar(`Orden ${o.numero} creada`); alCerrar(); void ir(`/ordenes/${o.id}`); })}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><BuscadorEquipo alElegir={(v) => f.poner('equipoId', v || undefined)} error={f.errores.equipoId} /></div>
          <Selector rotulo="Tipo" required vacio={null} opciones={TIPOS_ORDEN} {...f.campo('tipo')} /><Selector rotulo="Prioridad" required vacio={null} opciones={PRIORIDADES} {...f.campo('prioridad')} />
          <Entrada rotulo="Título" required maxLength={150} className="sm:col-span-2" {...f.campo('titulo')} /><AreaTexto rotulo="Descripción" required maxLength={2000} className="sm:col-span-2" {...f.campo('descripcion')} />
          <Selector rotulo="Técnico" vacio="Asignar después" opciones={useTecnicos()} {...f.campo('tecnicoId')} /><Entrada rotulo="Fecha límite" type="date" min={hoy()} {...f.campo('fechaLimite')} />
          <Selector rotulo="Lista de chequeo" className="sm:col-span-2" vacio="Automática en preventivos, según el tipo de equipo" opciones={(plantillas.data ?? []).filter((p) => p.activo)} {...f.campo('plantillaId')} />
        </div>
        <PieFormulario f={f} alCancelar={alCerrar} texto="Crear orden" />
      </form>
    </Modal>
  );
}
