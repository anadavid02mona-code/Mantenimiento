import { claveNueva, etiqueta, perfilEsquema, type UsuarioActual } from '@mantenimiento/shared';
import { z } from 'zod';
import { Alerta, Boton, Encabezado, Entrada, Tarjeta, useAvisos } from '../componentes/ui';
import { api } from '../lib/api';
import { useFormulario } from '../lib/ganchos';
import { useSesion } from '../lib/sesion';

const claveEsquema = z.object({ claveActual: z.string({ error: 'Campo obligatorio' }).min(1, 'Campo obligatorio'), claveNueva, repetir: z.string({ error: 'Campo obligatorio' }) }).refine((d) => d.claveNueva === d.repetir, { path: ['repetir'], message: 'Las contraseñas no coinciden' });
export function Perfil() {
  const { usuario, actualizar } = useSesion();
  const { avisar } = useAvisos();
  const f = useFormulario(perfilEsquema, { nombre: usuario.nombre, telefono: usuario.telefono });
  const c = useFormulario(claveEsquema, {});
  return <>
    <Encabezado titulo="Mi perfil" detalle={`${usuario.correo} · ${etiqueta(usuario.rol)}`} />
    <div className="grid items-start gap-4 md:grid-cols-2">
      <Tarjeta titulo="Datos personales"><form noValidate className="space-y-4" onSubmit={f.enviar(async (d) => { actualizar(await api.actualizar<UsuarioActual>('/api/auth/perfil', d)); avisar('Perfil guardado'); })}><Entrada rotulo="Nombre completo" required autoComplete="name" {...f.campo('nombre')} /><Entrada rotulo="Teléfono" type="tel" autoComplete="tel" {...f.campo('telefono')} />{f.general && <Alerta>{f.general}</Alerta>}<Boton type="submit" cargando={f.enviando}>Guardar</Boton></form></Tarjeta>
      <Tarjeta titulo="Cambiar contraseña"><form noValidate className="space-y-4" onSubmit={c.enviar(async (d) => { await api.actualizar('/api/auth/clave', { claveActual: d.claveActual, claveNueva: d.claveNueva }); for (const k of ['claveActual', 'claveNueva', 'repetir']) c.poner(k, undefined); avisar('Contraseña cambiada. Las demás sesiones se cerraron.'); })}>
        <Entrada rotulo="Contraseña actual" required type="password" autoComplete="current-password" {...c.campo('claveActual')} /><Entrada rotulo="Contraseña nueva" required type="password" autoComplete="new-password" ayuda="Mínimo 10 caracteres, con letras y números." {...c.campo('claveNueva')} /><Entrada rotulo="Repita la contraseña nueva" required type="password" autoComplete="new-password" {...c.campo('repetir')} />{c.general && <Alerta>{c.general}</Alerta>}<Boton type="submit" cargando={c.enviando}>Cambiar contraseña</Boton></form></Tarjeta>
    </div>
  </>;
}
