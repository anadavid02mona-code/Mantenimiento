import type { Equipo, HojaDeVida } from '@mantenimiento/shared';
import { useQuery } from '@tanstack/react-query';
import { MessageSquareWarning, Pencil, Printer, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Fotos } from '../componentes/Fotos';
import { Boton, Consulta, Dato, Encabezado, Insignia, Tarjeta, Vacio, useAvisos } from '../componentes/ui';
import { api, refrescar } from '../lib/api';
import { dinero, fecha, fechaHora } from '../lib/formato';
import { useSesion } from '../lib/sesion';
import { FormularioEquipo } from './Equipos';

export function DetalleEquipo() {
  const { id } = useParams();
  const { usuario } = useSesion();
  const { confirmar, avisar } = useAvisos();
  const ir = useNavigate();
  const [editar, setEditar] = useState(false);
  const personal = usuario.rol !== 'USUARIO';
  const q = useQuery({ queryKey: ['equipo', id], queryFn: () => api.obtener<Equipo>(`/api/equipos/${id}`) });
  return (
    <Consulta q={q}>{(e) => <>
      <Encabezado titulo={<span className="flex flex-wrap items-center gap-2">{e.codigo}<Insignia valor={e.estado} /></span>} detalle={`${e.tipo.nombre} · ${e.marca} ${e.modelo}`}>
        {e.estado !== 'DADO_DE_BAJA' && <Boton variante="secundario" icono={MessageSquareWarning} onClick={() => void ir(`/solicitudes?nueva=1&equipo=${e.id}&codigo=${encodeURIComponent(e.codigo)}`)}>Reportar falla</Boton>}
        {personal && <Boton icono={Pencil} onClick={() => setEditar(true)}>Editar</Boton>}
        {usuario.rol === 'ADMINISTRADOR' && <Boton variante="secundario" icono={Trash2} onClick={() => confirmar({ titulo: `Eliminar ${e.codigo}`, texto: 'Solo se puede eliminar un equipo registrado por error. Si ya tiene órdenes, cámbielo a «Dado de baja».', boton: 'Eliminar', accion: async () => { await api.eliminar(`/api/equipos/${e.id}`); avisar('Equipo eliminado'); void ir('/equipos'); await refrescar(); } })}>Eliminar</Boton>}
      </Encabezado>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Tarjeta titulo="Características" className="lg:col-span-2">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            <Dato rotulo="Serial">{e.serial}</Dato><Dato rotulo="Procesador">{e.cpu}</Dato><Dato rotulo="RAM">{e.ramGb && `${e.ramGb} GB`}</Dato><Dato rotulo="Disco">{e.discoGb && `${e.discoGb} GB`}</Dato><Dato rotulo="Sistema operativo">{e.sistemaOperativo}</Dato>
            <Dato rotulo="Ubicación">{e.area.sede.nombre} / {e.area.nombre}</Dato><Dato rotulo="Responsable">{e.responsable?.nombre}</Dato><Dato rotulo="Fecha de compra">{fecha(e.fechaCompra)}</Dato><Dato rotulo="Garantía hasta">{fecha(e.garantiaHasta)}</Dato>
            {e.observaciones && <div className="col-span-full"><Dato rotulo="Observaciones">{e.observaciones}</Dato></div>}
          </dl>
        </Tarjeta>
        <EtiquetaQr e={e} />
        <Tarjeta titulo="Fotos" className="lg:col-span-3"><Fotos ruta={`/api/equipos/${e.id}/fotos`} fotos={e.fotos ?? []} editable={personal} vacio="El equipo no tiene fotos." /></Tarjeta>
        {personal && <Historia id={e.id} />}
      </div>
      {editar && <FormularioEquipo equipo={e} alCerrar={() => setEditar(false)} alGuardar={() => undefined} />}
    </>}</Consulta>
  );
}

function EtiquetaQr({ e }: { e: Equipo }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let u = '', vivo = true;
    api.archivo(`/api/equipos/${e.id}/qr`).then((b) => { if (vivo) setUrl((u = URL.createObjectURL(b))); }, () => undefined);
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); };
  }, [e.id]);
  return (
    <Tarjeta titulo="Código QR" accion={<Boton variante="texto" icono={Printer} disabled={!url} onClick={() => window.print()}>Imprimir</Boton>}>
      <div className="etiqueta-qr flex flex-col items-center bg-white p-2 text-center">{url ? <img src={url} alt={`Código QR de ${e.codigo}`} className="h-36 w-36" /> : <div className="h-36 w-36 bg-slate-100" />}<p className="mt-1 text-base font-semibold">{e.codigo}</p><p className="text-xs">{e.marca} {e.modelo}</p></div>
      <p className="text-xs text-tinta-suave">Escanéelo con la aplicación móvil para abrir el equipo.</p>
    </Tarjeta>
  );
}

function Historia({ id }: { id: number }) {
  const q = useQuery({ queryKey: ['hoja', id], queryFn: () => api.obtener<HojaDeVida>(`/api/equipos/${id}/hoja-de-vida`) });
  return (
    <Tarjeta titulo="Hoja de vida" className="lg:col-span-3">
      <Consulta q={q}>{({ resumen: r, ordenes }) => (ordenes.length ? <>
        <dl className="mb-4 grid grid-cols-2 gap-3 rounded-md bg-slate-50 p-3 sm:grid-cols-4"><Dato rotulo="Intervenciones">{String(r.total)}</Dato><Dato rotulo="Correctivos">{String(r.correctivos)}</Dato><Dato rotulo="Preventivos">{String(r.preventivos)}</Dato><Dato rotulo="Costo acumulado">{dinero(r.costoTotal)}</Dato></dl>
        <ol className="space-y-4 border-l-2 border-borde pl-4">{ordenes.map((o) => (
          <li key={o.id}>
            <p className="flex flex-wrap items-center gap-2"><Link to={`/ordenes/${o.id}`} className="enlace">{o.numero}</Link><span className="font-medium">{o.titulo}</span><Insignia valor={o.tipo} /><Insignia valor={o.estado} /></p>
            <p className="text-xs text-tinta-suave">{fechaHora(o.creadaEn)} · {o.tecnico ?? 'Sin técnico'}{o.costo > 0 && ` · ${dinero(o.costo)}`}</p>
            {o.diagnostico && <p className="mt-1">Diagnóstico: {o.diagnostico}</p>}
            {o.actividades.length > 0 && <p>Trabajo: {o.actividades.map((a) => a.descripcion).join('; ')}</p>}
            {o.repuestos.length > 0 && <p>Repuestos: {o.repuestos.map((x) => `${x.nombre} × ${x.cantidad}`).join(', ')}</p>}
          </li>))}</ol>
      </> : <Vacio texto="El equipo todavía no tiene intervenciones." />)}</Consulta>
    </Tarjeta>
  );
}
