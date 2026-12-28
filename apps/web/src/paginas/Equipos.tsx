import { ESTADOS_EQUIPO, consulta, equipoEsquema, type Area, type Equipo, type Opcion, type Pagina, type Sede, type TipoEquipo } from '@mantenimiento/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AreaTexto, Boton, Buscador, Encabezado, Entrada, Insignia, Modal, PieFormulario, Selector, Tabla, useAvisos } from '../componentes/ui';
import { api } from '../lib/api';
import { useFiltros, useFormulario } from '../lib/ganchos';
import { useSesion } from '../lib/sesion';

export function Equipos() {
  const { usuario } = useSesion();
  const { filtros, poner } = useFiltros();
  const [nuevo, setNuevo] = useState(false);
  const ir = useNavigate();
  const q = useQuery({ queryKey: ['equipos', filtros], queryFn: () => api.obtener<Pagina<Equipo>>(`/api/equipos${consulta(filtros)}`), placeholderData: keepPreviousData });
  const tipos = useQuery({ queryKey: ['tipos'], queryFn: () => api.obtener<TipoEquipo[]>('/api/tipos-equipo') });
  const sedes = useQuery({ queryKey: ['sedes'], queryFn: () => api.obtener<Sede[]>('/api/sedes') });
  return (
    <>
      <Encabezado titulo="Equipos" detalle={usuario.rol === 'USUARIO' ? 'Equipos a su cargo o de su área' : 'Inventario de equipos de cómputo'}>{usuario.rol !== 'USUARIO' && <Boton icono={Plus} onClick={() => setNuevo(true)}>Nuevo equipo</Boton>}</Encabezado>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <Buscador valor={filtros.buscar} alCambiar={(buscar) => poner({ buscar })} texto="Código, serial, marca, modelo o responsable" />
        <Selector rotulo="Estado" vacio="Todos" opciones={ESTADOS_EQUIPO} value={filtros.estado ?? ''} onChange={(e) => poner({ estado: e.target.value })} />
        <Selector rotulo="Tipo" vacio="Todos" opciones={tipos.data ?? []} value={filtros.tipoId ?? ''} onChange={(e) => poner({ tipoId: e.target.value })} />
        {usuario.rol !== 'USUARIO' && <Selector rotulo="Sede" vacio="Todas" opciones={sedes.data ?? []} value={filtros.sedeId ?? ''} onChange={(e) => poner({ sedeId: e.target.value })} />}
      </div>
      <Tabla q={q} vacio="No hay equipos con estos filtros." alPaginar={(pagina) => poner({ pagina })} columnas={[
        { titulo: 'Código', ver: (e) => <Link to={`/equipos/${e.id}`} className="enlace">{e.codigo}</Link> }, { titulo: 'Tipo', ver: (e) => e.tipo.nombre },
        { titulo: 'Marca y modelo', ver: (e) => <>{e.marca} {e.modelo}<span className="block text-xs text-tinta-suave">Serial {e.serial}</span></> },
        { titulo: 'Ubicación', ver: (e) => <>{e.area.nombre}<span className="block text-xs text-tinta-suave">{e.area.sede.nombre}</span></> },
        { titulo: 'Responsable', ver: (e) => e.responsable?.nombre ?? '—' }, { titulo: 'Estado', ver: (e) => <Insignia valor={e.estado} /> },
      ]} />
      {nuevo && <FormularioEquipo alCerrar={() => setNuevo(false)} alGuardar={(e) => void ir(`/equipos/${e.id}`)} />}
    </>
  );
}

export function FormularioEquipo({ equipo, alCerrar, alGuardar }: { equipo?: Equipo; alCerrar(): void; alGuardar(e: Equipo): void }) {
  const { avisar } = useAvisos();
  const f = useFormulario(equipoEsquema, equipo ? { ...equipo, fechaCompra: equipo.fechaCompra?.slice(0, 10), garantiaHasta: equipo.garantiaHasta?.slice(0, 10) } : { estado: 'OPERATIVO' });
  const tipos = useQuery({ queryKey: ['tipos'], queryFn: () => api.obtener<TipoEquipo[]>('/api/tipos-equipo') });
  const areas = useQuery({ queryKey: ['areas'], queryFn: () => api.obtener<Area[]>('/api/areas') });
  const usuarios = useQuery({ queryKey: ['usuarios', 'opciones'], queryFn: () => api.obtener<Opcion[]>('/api/usuarios/opciones') });
  const guardar = f.enviar(async (d) => {
    const e = equipo ? await api.actualizar<Equipo>(`/api/equipos/${equipo.id}`, d) : await api.crear<Equipo>('/api/equipos', d);
    avisar('Equipo guardado');
    alCerrar();
    alGuardar(e);
  });
  return (
    <Modal titulo={equipo ? `Editar ${equipo.codigo}` : 'Nuevo equipo'} alCerrar={alCerrar} ancho="max-w-3xl">
      <form noValidate onSubmit={guardar}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Entrada rotulo="Código interno" required maxLength={30} {...f.campo('codigo')} /><Entrada rotulo="Serial" required maxLength={80} {...f.campo('serial')} />
          <Selector rotulo="Tipo" required opciones={tipos.data ?? []} {...f.campo('tipoId')} /><Entrada rotulo="Marca" required maxLength={60} {...f.campo('marca')} /><Entrada rotulo="Modelo" required maxLength={80} {...f.campo('modelo')} />
          <Selector rotulo="Área" required opciones={(areas.data ?? []).filter((a) => a.activo || a.id === equipo?.areaId).map((a) => ({ id: a.id, nombre: `${a.sede.nombre} / ${a.nombre}` }))} {...f.campo('areaId')} />
          <Entrada rotulo="Procesador" maxLength={120} {...f.campo('cpu')} /><Entrada rotulo="RAM (GB)" type="number" min={0} {...f.campo('ramGb')} /><Entrada rotulo="Disco (GB)" type="number" min={0} {...f.campo('discoGb')} />
          <Entrada rotulo="Sistema operativo" maxLength={100} {...f.campo('sistemaOperativo')} /><Selector rotulo="Responsable" vacio="Sin responsable" opciones={usuarios.data ?? []} {...f.campo('responsableId')} />
          <Selector rotulo="Estado" vacio={null} opciones={ESTADOS_EQUIPO} {...f.campo('estado')} /><Entrada rotulo="Fecha de compra" type="date" {...f.campo('fechaCompra')} /><Entrada rotulo="Garantía hasta" type="date" {...f.campo('garantiaHasta')} />
          <AreaTexto rotulo="Observaciones" maxLength={1000} className="sm:col-span-2 lg:col-span-3" {...f.campo('observaciones')} />
        </div>
        <PieFormulario f={f} alCancelar={alCerrar} />
      </form>
    </Modal>
  );
}
