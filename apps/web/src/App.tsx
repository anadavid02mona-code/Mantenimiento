import type { Rol } from '@mantenimiento/shared';
import { Suspense, lazy } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router';
import { Cargando, Falla, Vacio } from './componentes/ui';
import { useAcceso } from './lib/sesion';
import { Entrar, Recuperar, Restablecer } from './paginas/Acceso';
import { Auditoria } from './paginas/Auditoria';
import { Catalogos } from './paginas/Catalogos';
import { Checklists } from './paginas/Checklists';
import { DetalleEquipo } from './paginas/DetalleEquipo';
import { DetalleOrden } from './paginas/DetalleOrden';
import { Equipos } from './paginas/Equipos';
import { Marco } from './paginas/Marco';
import { Ordenes } from './paginas/Ordenes';
import { Perfil } from './paginas/Perfil';
import { Preventivos } from './paginas/Preventivos';
import { Reportes } from './paginas/Reportes';
import { Repuestos } from './paginas/Repuestos';
import { Solicitudes } from './paginas/Solicitudes';
import { Usuarios } from './paginas/Usuarios';

const Inicio = lazy(() => import('./paginas/Inicio')); // las gráficas se descargan solo al abrir el tablero
const NoExiste = () => <Vacio texto="Esta página no existe o no tiene permiso para verla."><Link to="/" className="enlace">Ir al inicio</Link></Vacio>;

export function App() {
  const { usuario, cargando, error, reintentar } = useAcceso();
  if (cargando) return <Cargando />;
  if (error) return <Falla error={new Error(error)} reintentar={reintentar} />;
  if (!usuario) {
    return <Routes><Route path="/recuperar" element={<Recuperar />} /><Route path="/restablecer" element={<Restablecer />} /><Route path="*" element={<Entrar />} /></Routes>;
  }
  const solo = (roles: Rol[], pagina: React.ReactNode) => (roles.includes(usuario.rol) ? pagina : <NoExiste />);
  const personal: Rol[] = ['ADMINISTRADOR', 'TECNICO'], admin: Rol[] = ['ADMINISTRADOR'];
  return (
    <Routes>
      <Route path="/restablecer" element={<Restablecer />} />
      <Route element={<Marco />}>
        <Route index element={<Suspense fallback={<Cargando />}><Inicio /></Suspense>} />
        <Route path="equipos" element={<Equipos />} />
        <Route path="equipos/:id" element={<DetalleEquipo />} />
        <Route path="ordenes" element={<Ordenes />} />
        <Route path="ordenes/:id" element={<DetalleOrden />} />
        <Route path="solicitudes" element={<Solicitudes />} />
        <Route path="preventivos" element={solo(personal, <Preventivos />)} />
        <Route path="checklists" element={solo(admin, <Checklists />)} />
        <Route path="repuestos" element={solo(personal, <Repuestos />)} />
        <Route path="reportes" element={solo(personal, <Reportes />)} />
        <Route path="usuarios" element={solo(admin, <Usuarios />)} />
        <Route path="sedes" element={solo(admin, <Catalogos />)} />
        <Route path="auditoria" element={solo(admin, <Auditoria />)} />
        <Route path="perfil" element={<Perfil />} />
        <Route path="recuperar" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NoExiste />} />
      </Route>
    </Routes>
  );
}
