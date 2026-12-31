import { claveNueva, loginEsquema, recuperarEsquema } from '@mantenimiento/shared';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { Alerta, Boton, Entrada } from '../componentes/ui';
import { api } from '../lib/api';
import { useFormulario } from '../lib/ganchos';
import { useAcceso } from '../lib/sesion';

function Panel({ titulo, detalle, children }: { titulo: string; detalle: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="tarjeta w-full max-w-sm p-6">
        <div className="mb-5 flex items-center gap-3"><img src="/icono.svg" alt="" className="h-10 w-10" /><span className="text-lg font-semibold leading-tight text-marca-700">SIGTEC<span className="block text-xs font-normal text-tinta-suave">Gestión de mantenimiento tecnológico</span></span></div>
        <h1>{titulo}</h1><p className="mb-4 mt-1 text-tinta-suave">{detalle}</p>{children}
      </div>
    </main>
  );
}

export function Entrar() {
  const { entrar } = useAcceso();
  const f = useFormulario(loginEsquema, {});
  return (
    <Panel titulo="Iniciar sesión" detalle="Use el correo de su cuenta.">
      <form noValidate className="space-y-4" onSubmit={f.enviar((d) => entrar(d.correo, d.clave))}>
        <Entrada rotulo="Correo" type="email" autoComplete="username" autoFocus {...f.campo('correo')} />
        <Entrada rotulo="Contraseña" type="password" autoComplete="current-password" {...f.campo('clave')} />
        {f.general && <Alerta>{f.general}</Alerta>}
        <Boton type="submit" cargando={f.enviando} className="w-full">Entrar</Boton>
        <p className="text-center"><Link to="/recuperar" className="enlace">Olvidé mi contraseña</Link></p>
      </form>
    </Panel>
  );
}

export function Recuperar() {
  const f = useFormulario(recuperarEsquema, {});
  const [mensaje, setMensaje] = useState('');
  return (
    <Panel titulo="Recuperar contraseña" detalle="Le enviaremos un enlace para crear una nueva.">
      {mensaje ? <p role="status">{mensaje}</p> : (
        <form noValidate className="space-y-4" onSubmit={f.enviar(async (d) => setMensaje((await api.crear<{ mensaje: string }>('/api/auth/recuperar', d)).mensaje))}>
          <Entrada rotulo="Correo" type="email" autoComplete="username" autoFocus {...f.campo('correo')} />
          {f.general && <Alerta>{f.general}</Alerta>}
          <Boton type="submit" cargando={f.enviando} className="w-full">Enviar enlace</Boton>
        </form>
      )}
      <p className="mt-4 text-center"><Link to="/" className="enlace">Volver al inicio de sesión</Link></p>
    </Panel>
  );
}

const nuevaEsquema = z.object({ clave: claveNueva, repetir: z.string() }).refine((d) => d.clave === d.repetir, { path: ['repetir'], message: 'Las contraseñas no coinciden' });
export function Restablecer() {
  // El token viaja tras el #, que el navegador no envía al servidor ni queda en los registros
  const [token] = useState(() => window.location.hash.slice(1));
  const [listo, setListo] = useState(false);
  const ir = useNavigate();
  const { usuario, salir } = useAcceso();
  const f = useFormulario(nuevaEsquema, {});
  if (!token) return <Panel titulo="Enlace no válido" detalle="Abra el enlace completo que recibió."><Link to="/recuperar" className="enlace">Pedir otro enlace</Link></Panel>;
  if (listo) return <Panel titulo="Contraseña guardada" detalle="Ya puede entrar con su contraseña nueva."><Boton onClick={() => void ir('/')}>Iniciar sesión</Boton></Panel>;
  return (
    <Panel titulo="Crear contraseña" detalle="Mínimo 10 caracteres, con letras y números.">
      <form noValidate className="space-y-4" onSubmit={f.enviar(async (d) => { await api.crear('/api/auth/restablecer', { token, clave: d.clave }); if (usuario) await salir(); setListo(true); })}>
        <Entrada rotulo="Contraseña nueva" type="password" autoComplete="new-password" autoFocus {...f.campo('clave')} />
        <Entrada rotulo="Repita la contraseña" type="password" autoComplete="new-password" {...f.campo('repetir')} />
        {f.general && <Alerta>{f.general}</Alerta>}
        <Boton type="submit" cargando={f.enviando} className="w-full">Guardar contraseña</Boton>
      </form>
    </Panel>
  );
}
