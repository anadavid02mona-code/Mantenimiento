import { etiqueta, type Notificacion, type Rol } from '@mantenimiento/shared';
import { useQuery } from '@tanstack/react-query';
import { Bell, Boxes, CalendarClock, ClipboardCheck, ClipboardList, FileBarChart, LayoutDashboard, LogOut, MapPin, Menu, MessageSquareWarning, Monitor, ScrollText, UserCircle, Users, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Boton, BotonIcono, Consulta, Vacio } from '../componentes/ui';
import { api, consultas } from '../lib/api';
import { fechaHora } from '../lib/formato';
import { useSesion } from '../lib/sesion';

const T: Rol[] = ['ADMINISTRADOR', 'TECNICO', 'USUARIO'], P: Rol[] = ['ADMINISTRADOR', 'TECNICO'], A: Rol[] = ['ADMINISTRADOR'];
const MENU: [string, string, LucideIcon, Rol[]][] = [
  ['/', 'Inicio', LayoutDashboard, T], ['/equipos', 'Equipos', Monitor, T], ['/ordenes', 'Órdenes', ClipboardList, T], ['/solicitudes', 'Solicitudes', MessageSquareWarning, T],
  ['/preventivos', 'Preventivos', CalendarClock, P], ['/repuestos', 'Repuestos', Boxes, P], ['/reportes', 'Reportes', FileBarChart, P],
  ['/checklists', 'Listas de chequeo', ClipboardCheck, A], ['/sedes', 'Sedes y áreas', MapPin, A], ['/usuarios', 'Usuarios', Users, A], ['/auditoria', 'Auditoría', ScrollText, A],
];

export function Marco() {
  const { usuario, salir } = useSesion();
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setMenu(false), [pathname]);
  return (
    <div className="min-h-screen lg:pl-60">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">Saltar al contenido</a>
      {menu && <button type="button" aria-label="Cerrar menú" className="fixed inset-0 z-30 bg-marca-900/40 lg:hidden" onClick={() => setMenu(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 w-60 flex-col bg-marca-900 text-marca-100 lg:flex ${menu ? 'flex' : 'hidden'}`}>
        <div className="flex h-14 items-center gap-2.5 px-4 font-semibold text-white"><img src="/icono.svg" alt="" className="h-8 w-8 rounded-lg ring-1 ring-white/20" />Mantenimiento
          <button type="button" aria-label="Cerrar menú" className="ml-auto p-2 lg:hidden" onClick={() => setMenu(false)}><X size={18} /></button>
        </div>
        <nav aria-label="Principal" className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {MENU.filter(([, , , roles]) => roles.includes(usuario.rol)).map(([a, texto, Icono]) => (
            <NavLink key={a} to={a} end={a === '/'} className={({ isActive }) => `flex items-center gap-3 rounded-md px-3 py-2 focus-visible:outline-white ${isActive ? 'bg-marca-700 font-semibold text-white' : 'hover:bg-marca-800'}`}><Icono size={18} aria-hidden />{texto}</NavLink>))}
        </nav>
      </aside>
      <header className="sticky top-0 z-20 flex h-14 items-center gap-1 border-b border-borde bg-white px-3 sm:px-5">
        <div className="lg:hidden"><BotonIcono icono={Menu} titulo="Abrir menú" onClick={() => setMenu(true)} /></div>
        <div className="ml-auto flex items-center gap-1">
          <Avisos />
          <NavLink to="/perfil" className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-slate-100"><UserCircle size={22} className="text-tinta-suave" aria-hidden /><span className="hidden text-left leading-tight sm:block"><span className="block font-medium">{usuario.nombre}</span><span className="block text-xs text-tinta-suave">{etiqueta(usuario.rol)}</span></span><span className="sr-only sm:hidden">Mi perfil</span></NavLink>
          <BotonIcono icono={LogOut} titulo="Cerrar sesión" onClick={() => void salir()} />
        </div>
      </header>
      <main id="contenido" className="mx-auto max-w-7xl p-3 sm:p-5"><Outlet /></main>
    </div>
  );
}

function Avisos() {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const ir = useNavigate();
  const q = useQuery({ queryKey: ['notificaciones'], queryFn: () => api.obtener<{ datos: Notificacion[]; sinLeer: number }>('/api/notificaciones'), refetchInterval: 60_000 });
  const n = q.data?.sinLeer ?? 0;
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAbierto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
  }, [abierto]);
  const leer = async (id?: number) => { await api.crear(id ? `/api/notificaciones/${id}/leida` : '/api/notificaciones/leidas').catch(() => undefined); await consultas.invalidateQueries({ queryKey: ['notificaciones'] }); };
  const abrir = (x: Notificacion) => { if (!x.leidaEn) void leer(x.id); setAbierto(false); const a = x.ordenId ? `/ordenes/${x.ordenId}` : x.tipo === 'STOCK' ? '/repuestos?bajos=true' : x.tipo === 'SOLICITUD' ? '/solicitudes' : '/'; void ir(a); };
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={n ? `Notificaciones, ${n} sin leer` : 'Notificaciones'} aria-expanded={abierto} onClick={() => setAbierto(!abierto)} className="relative flex h-9 w-9 items-center justify-center rounded-md text-tinta-suave hover:bg-slate-100">
        <Bell size={18} aria-hidden />{n > 0 && <span className="absolute right-0 top-0 min-w-4 rounded-full bg-red-700 px-1 text-[10px] font-semibold leading-4 text-white">{n > 99 ? '99+' : n}</span>}
      </button>
      {abierto && (
        <div className="fixed right-2 top-14 w-[calc(100vw-1rem)] max-w-sm rounded-lg border border-borde bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-borde px-3 py-1.5"><h2>Notificaciones</h2><Boton variante="texto" disabled={!n} onClick={() => void leer()}>Marcar leídas</Boton></div>
          <div className="max-h-96 overflow-y-auto"><Consulta q={q}>{(d) => (d.datos.length ? <ul>{d.datos.map((x) => (
            <li key={x.id}><button type="button" onClick={() => abrir(x)} className={`w-full border-b border-slate-100 px-3 py-2 text-left hover:bg-slate-50 ${x.leidaEn ? '' : 'bg-marca-50'}`}>
              <span className="font-medium">{x.titulo}{!x.leidaEn && <span className="sr-only"> (sin leer)</span>}</span><span className="block">{x.mensaje}</span><span className="block text-xs text-tinta-suave">{fechaHora(x.creadaEn)}</span>
            </button></li>))}</ul> : <Vacio texto="No tiene notificaciones." />)}</Consulta></div>
        </div>
      )}
    </div>
  );
}
