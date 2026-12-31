import { ESTADOS_SOLICITUD, PRIORIDADES, consulta, gestiona, convertirSolicitudEsquema, rechazarSolicitudEsquema, solicitudEsquema, type OrdenDetalle, type Pagina, type Solicitud } from '@mantenimiento/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { BuscadorEquipo } from '../componentes/BuscadorEquipo';
import { AreaTexto, Boton, Buscador, Encabezado, Entrada, Insignia, Modal, PieFormulario, Selector, Tabla, useAvisos } from '../componentes/ui';
import { api } from '../lib/api';
import { fechaHora, hoy } from '../lib/formato';
import { useFiltros, useFormulario } from '../lib/ganchos';
import { useSesion } from '../lib/sesion';
import { useTecnicos } from './Ordenes';

export function Solicitudes() {
  const { usuario } = useSesion();
  const { filtros: { nueva, equipo, codigo, ...filtros }, poner } = useFiltros();
  const [atender, setAtender] = useState<{ s: Solicitud; modo: 'convertir' | 'rechazar' } | null>(null);
  const gestor = gestiona(usuario.rol);
  const q = useQuery({ queryKey: ['solicitudes', filtros], queryFn: () => api.obtener<Pagina<Solicitud>>(`/api/solicitudes${consulta(filtros)}`), placeholderData: keepPreviousData });
  return (
    <>
      <Encabezado titulo="Solicitudes de falla" detalle={gestor ? 'Reportes de los usuarios por convertir en órdenes' : 'Sus reportes y el estado en que van'}><Boton icono={Plus} onClick={() => poner({ nueva: 1 })}>Reportar falla</Boton></Encabezado>
      <div className="mb-3 flex flex-wrap items-end gap-3"><Buscador valor={filtros.buscar} alCambiar={(buscar) => poner({ buscar })} texto="Título o equipo" /><Selector rotulo="Estado" vacio="Todos" opciones={ESTADOS_SOLICITUD} value={filtros.estado ?? ''} onChange={(e) => poner({ estado: e.target.value })} /></div>
      <Tabla q={q} vacio="No hay solicitudes." alPaginar={(pagina) => poner({ pagina })} columnas={[
        { titulo: 'Falla', ver: (s) => <><span className="font-medium">{s.titulo}</span><span className="block max-w-xl text-tinta-suave">{s.descripcion}</span>{s.motivoRechazo && <span className="block text-xs">Motivo del rechazo: {s.motivoRechazo}</span>}</> },
        { titulo: 'Equipo', ver: (s) => <Link to={`/equipos/${s.equipo.id}`} className="enlace">{s.equipo.codigo}</Link> }, ...(gestor ? [{ titulo: 'Reportada por', ver: (s: Solicitud) => s.reportadaPor.nombre }] : []),
        { titulo: 'Fecha', ver: (s) => <span className="whitespace-nowrap">{fechaHora(s.creadaEn)}</span> },
        { titulo: 'Estado', ver: (s) => (s.orden ? <span className="flex flex-col items-start gap-1"><Insignia valor={s.orden.estado} /><Link to={`/ordenes/${s.orden.id}`} className="enlace">Ver orden</Link></span> : <Insignia valor={s.estado} />) },
        ...(gestor ? [{ titulo: 'Acciones', ver: (s: Solicitud) => s.estado === 'PENDIENTE' && <span className="flex gap-1"><Boton onClick={() => setAtender({ s, modo: 'convertir' })}>Crear orden</Boton><Boton variante="secundario" onClick={() => setAtender({ s, modo: 'rechazar' })}>Rechazar</Boton></span> }] : []),
      ]} />
      {nueva && <Nueva equipo={equipo} codigo={codigo} alCerrar={() => poner({ nueva: '', equipo: '', codigo: '' })} />}
      {atender?.modo === 'convertir' && <Convertir s={atender.s} alCerrar={() => setAtender(null)} />}{atender?.modo === 'rechazar' && <Rechazar s={atender.s} alCerrar={() => setAtender(null)} />}
    </>
  );
}
function Nueva({ equipo, codigo, alCerrar }: { equipo?: string; codigo?: string; alCerrar(): void }) {
  const f = useFormulario(solicitudEsquema, { equipoId: equipo });
  const { avisar } = useAvisos();
  return <Modal titulo="Reportar falla" alCerrar={alCerrar}><form noValidate className="space-y-4" onSubmit={f.enviar(async (d) => { await api.crear('/api/solicitudes', d); avisar('Reporte enviado'); alCerrar(); })}>
    <BuscadorEquipo inicial={codigo} alElegir={(v) => f.poner('equipoId', v || undefined)} error={f.errores.equipoId} /><Entrada rotulo="Qué falla" required maxLength={150} placeholder="Por ejemplo: la pantalla no enciende" {...f.campo('titulo')} />
    <AreaTexto rotulo="Descripción" required maxLength={2000} rows={4} ayuda="Indique desde cuándo ocurre y si aparece algún mensaje." {...f.campo('descripcion')} /><PieFormulario f={f} alCancelar={alCerrar} texto="Enviar reporte" /></form></Modal>;
}
function Convertir({ s, alCerrar }: { s: Solicitud; alCerrar(): void }) {
  const f = useFormulario(convertirSolicitudEsquema, { prioridad: 'MEDIA' });
  const ir = useNavigate();
  const { avisar } = useAvisos();
  const tecnicos = useTecnicos();
  return <Modal titulo="Crear orden desde la solicitud" alCerrar={alCerrar}><form noValidate className="space-y-4" onSubmit={f.enviar(async (d) => { const o = await api.crear<OrdenDetalle>(`/api/solicitudes/${s.id}/convertir`, d); avisar(`Orden ${o.numero} creada`); alCerrar(); void ir(`/ordenes/${o.id}`); })}>
    <p><strong>{s.equipo.codigo}</strong> · {s.titulo}</p><Selector rotulo="Prioridad" vacio={null} opciones={PRIORIDADES} {...f.campo('prioridad')} /><Selector rotulo="Técnico" vacio="Asignar después" opciones={tecnicos} {...f.campo('tecnicoId')} />
    <Entrada rotulo="Fecha límite" type="date" min={hoy()} {...f.campo('fechaLimite')} /><PieFormulario f={f} alCancelar={alCerrar} texto="Crear orden" /></form></Modal>;
}
function Rechazar({ s, alCerrar }: { s: Solicitud; alCerrar(): void }) {
  const f = useFormulario(rechazarSolicitudEsquema, {});
  return <Modal titulo="Rechazar solicitud" alCerrar={alCerrar}><form noValidate className="space-y-4" onSubmit={f.enviar(async (d) => { await api.crear(`/api/solicitudes/${s.id}/rechazar`, d); alCerrar(); })}>
    <p><strong>{s.equipo.codigo}</strong> · {s.titulo}</p><AreaTexto rotulo="Motivo" required maxLength={500} ayuda="Lo verá la persona que reportó la falla." {...f.campo('motivo')} /><PieFormulario f={f} alCancelar={alCerrar} texto="Rechazar" /></form></Modal>;
}
