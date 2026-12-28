import { ROLES, consulta, etiqueta, usuarioEsquema, type Area, type Pagina, type Usuario } from '@mantenimiento/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Copy, KeyRound, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { Boton, BotonIcono, Buscador, Casilla, Encabezado, Entrada, Insignia, Modal, PieFormulario, Selector, Tabla, useAvisos } from '../componentes/ui';
import { api } from '../lib/api';
import { useFiltros, useFormulario } from '../lib/ganchos';

interface Enlace { enviado: boolean; enlace: string | null }
export function Usuarios() {
  const { filtros, poner } = useFiltros();
  const [editar, setEditar] = useState<Usuario | 'nuevo' | null>(null);
  const [enlace, setEnlace] = useState<Enlace & { nombre: string } | null>(null);
  const { confirmar } = useAvisos();
  const q = useQuery({ queryKey: ['usuarios', filtros], queryFn: () => api.obtener<Pagina<Usuario>>(`/api/usuarios${consulta(filtros)}`), placeholderData: keepPreviousData });
  return <>
    <Encabezado titulo="Usuarios" detalle="Cuentas y permisos"><Boton icono={Plus} onClick={() => setEditar('nuevo')}>Nuevo usuario</Boton></Encabezado>
    <div className="mb-3 flex flex-wrap items-end gap-3"><Buscador valor={filtros.buscar} alCambiar={(buscar) => poner({ buscar })} texto="Nombre o correo" /><Selector rotulo="Rol" vacio="Todos" opciones={ROLES} value={filtros.rol ?? ''} onChange={(e) => poner({ rol: e.target.value })} /></div>
    <Tabla q={q} vacio="No hay usuarios con estos filtros." alPaginar={(pagina) => poner({ pagina })} columnas={[
      { titulo: 'Nombre', ver: (u) => <><span className="font-medium">{u.nombre}</span><span className="block text-xs text-tinta-suave">{u.correo}</span></> }, { titulo: 'Rol', ver: (u) => etiqueta(u.rol) }, { titulo: 'Área', ver: (u) => (u.area ? `${u.area.sede.nombre} / ${u.area.nombre}` : '—') },
      { titulo: 'Estado', ver: (u) => <Insignia valor={u.activo ? 'OPERATIVO' : 'CANCELADA'} texto={u.activo ? 'Activo' : 'Inactivo'} /> },
      { titulo: 'Acciones', ver: (u) => <span className="flex"><BotonIcono icono={Pencil} titulo={`Editar ${u.nombre}`} onClick={() => setEditar(u)} /><BotonIcono icono={KeyRound} titulo={`Enlace de contraseña para ${u.nombre}`} disabled={!u.activo} onClick={() => confirmar({ titulo: 'Enlace de contraseña', texto: `Se creará un enlace de un solo uso para que ${u.nombre} defina una contraseña nueva. Los enlaces anteriores dejarán de servir.`, boton: 'Crear enlace', accion: async () => setEnlace({ ...(await api.crear<Enlace>(`/api/usuarios/${u.id}/enlace-clave`)), nombre: u.nombre }) })} /></span> },
    ]} />
    {editar && <Formulario u={editar === 'nuevo' ? undefined : editar} alCerrar={() => setEditar(null)} alCrear={(e, nombre) => setEnlace({ ...e, nombre })} />}
    {enlace && <Modal titulo="Acceso de la cuenta" alCerrar={() => setEnlace(null)}>{enlace.enviado ? <p>Se envió un correo a {enlace.nombre} para que defina su contraseña.</p> : <><p className="mb-3">Entregue este enlace a {enlace.nombre} por un medio privado. Sirve una sola vez y vence pronto.</p><Enlazar enlace={enlace.enlace!} /></>}</Modal>}
  </>;
}
function Enlazar({ enlace }: { enlace: string }) {
  const { avisar } = useAvisos();
  return <div className="flex items-end gap-2"><Entrada rotulo="Enlace" className="flex-1" readOnly value={enlace} onFocus={(e) => e.target.select()} /><Boton variante="secundario" icono={Copy} onClick={() => void navigator.clipboard.writeText(enlace).then(() => avisar('Enlace copiado'))}>Copiar</Boton></div>;
}
function Formulario({ u, alCerrar, alCrear }: { u?: Usuario; alCerrar(): void; alCrear(e: Enlace, nombre: string): void }) {
  const f = useFormulario(usuarioEsquema, u ? { ...u } : { rol: 'USUARIO', activo: true });
  const areas = useQuery({ queryKey: ['areas'], queryFn: () => api.obtener<Area[]>('/api/areas') });
  const { avisar } = useAvisos();
  return <Modal titulo={u ? 'Editar usuario' : 'Nuevo usuario'} alCerrar={alCerrar}><form noValidate className="space-y-4" onSubmit={f.enviar(async (d) => { if (u) { await api.actualizar(`/api/usuarios/${u.id}`, d); avisar('Usuario guardado'); } else alCrear(await api.crear<Enlace>('/api/usuarios', d), d.nombre); alCerrar(); })}>
    <Entrada rotulo="Nombre completo" required maxLength={120} {...f.campo('nombre')} /><Entrada rotulo="Correo" required type="email" maxLength={150} {...f.campo('correo')} /><div className="grid grid-cols-2 gap-4"><Selector rotulo="Rol" vacio={null} opciones={ROLES} {...f.campo('rol')} /><Entrada rotulo="Teléfono" type="tel" maxLength={30} {...f.campo('telefono')} /></div>
    <Selector rotulo="Área" vacio="Sin área" ayuda="Un usuario ve los equipos de su área y los que tiene a cargo." opciones={(areas.data ?? []).map((a) => ({ id: a.id, nombre: `${a.sede.nombre} / ${a.nombre}` }))} {...f.campo('areaId')} />{u && <Casilla rotulo="Cuenta activa" checked={Boolean(f.valores.activo)} onChange={(v) => f.poner('activo', v)} />}<PieFormulario f={f} alCancelar={alCerrar} /></form></Modal>;
}
