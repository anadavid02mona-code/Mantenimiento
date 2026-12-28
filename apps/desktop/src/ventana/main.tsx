import { etiqueta } from '@mantenimiento/shared';
import { QueryClientProvider } from '@tanstack/react-query';
import { ClipboardList, Cpu, LogOut, MessageSquareWarning, Monitor } from 'lucide-react';
import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, NavLink, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router';
import { BotonIcono, Cargando, Falla, ProveedorAvisos } from '@web/componentes/ui';
import '@web/estilos.css';
import { ProveedorSesion, useAcceso, useSesion } from '@web/lib/sesion';
import { Entrar, Recuperar } from '@web/paginas/Acceso';
import { DetalleEquipo } from '@web/paginas/DetalleEquipo';
import { DetalleOrden } from '@web/paginas/DetalleOrden';
import { Equipos } from '@web/paginas/Equipos';
import { Ordenes } from '@web/paginas/Ordenes';
import { Solicitudes } from '@web/paginas/Solicitudes';
import { EsteComputador } from './EsteComputador';
import { consultas } from './api';

const PESTANAS = [['/', 'Este computador', Cpu], ['/equipos', 'Equipos', Monitor], ['/ordenes', 'Órdenes', ClipboardList], ['/solicitudes', 'Solicitudes', MessageSquareWarning]] as const;
function Marco() {
  const { usuario, salir } = useSesion();
  return <div className="flex h-screen flex-col">
    <header className="flex items-center gap-1 bg-marca-900 px-3 text-marca-100"><nav aria-label="Principal" className="flex">{PESTANAS.map(([a, t, I]) => <NavLink key={a} to={a} end={a === '/'} className={({ isActive }) => `flex items-center gap-2 border-b-2 px-4 py-3 focus-visible:outline-white ${isActive ? 'border-white font-semibold text-white' : 'border-transparent hover:text-white'}`}><I size={17} aria-hidden />{t}</NavLink>)}</nav>
      <span className="ml-auto text-right leading-tight"><span className="block font-medium text-white">{usuario.nombre}</span><span className="block text-xs">{etiqueta(usuario.rol)}</span></span><span className="ml-2 rounded-md bg-white"><BotonIcono icono={LogOut} titulo="Cerrar sesión" onClick={() => void salir()} /></span></header>
    <main className="min-h-0 flex-1 overflow-y-auto p-5"><Outlet /></main></div>;
}
function App() {
  const { usuario, cargando, error, reintentar } = useAcceso();
  const ir = useNavigate();
  useEffect(() => window.escritorio.alNavegar((ruta) => void ir(ruta)), [ir]);
  if (cargando) return <Cargando />;
  if (error) return <Falla error={new Error(error)} reintentar={reintentar} />;
  if (!usuario) return <Routes><Route path="/recuperar" element={<Recuperar />} /><Route path="*" element={<Entrar />} /></Routes>;
  return <Routes><Route element={<Marco />}><Route index element={<EsteComputador />} /><Route path="equipos" element={<Equipos />} /><Route path="equipos/:id" element={<DetalleEquipo />} /><Route path="ordenes" element={<Ordenes />} /><Route path="ordenes/:id" element={<DetalleOrden />} /><Route path="solicitudes" element={<Solicitudes />} /><Route path="*" element={<Navigate to="/" replace />} /></Route></Routes>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={consultas}><ProveedorSesion><MemoryRouter><ProveedorAvisos><App /></ProveedorAvisos></MemoryRouter></ProveedorSesion></QueryClientProvider></StrictMode>);
