import type { Response } from 'express';
import { z } from 'zod';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { noEncontrado } from '../../nucleo/errores';
import { prisma } from '../../nucleo/prisma';
import { crearModulo } from '../../nucleo/ruta';
import { visiblePara as equiposVisibles } from '../equipos/equipos.repositorio';
import { visiblePara as ordenesVisibles } from '../ordenes/ordenes.repositorio';
import { rutaEnDisco } from './archivos.servicio';

/** Una imagen se puede ver si se puede ver la orden o el equipo al que pertenece. */
async function descargar(usuario: UsuarioSesion, id: string, res: Response) {
  const a = z.uuid().safeParse(id).success && await prisma.archivo.findFirst({
    where: { id, OR: [
      { ordenId: { not: null }, orden: usuario.rol === 'TECNICO' ? {} : ordenesVisibles(usuario) },
      { equipoId: { not: null }, equipo: equiposVisibles(usuario) },
    ] },
  });
  if (!a) throw noEncontrado('Archivo');
  res.set({ 'Content-Type': a.mime, 'Cache-Control': 'private, max-age=3600', 'Content-Disposition': 'inline' });
  await new Promise<void>((ok, error) => res.sendFile(rutaEnDisco(a.id), { dotfiles: 'allow' }, (e) => (e ? error(e) : ok())));
}

const m = crearModulo('Archivos', '/api/archivos');
m.ruta('get', '/:id', { resumen: 'Ver una imagen', acceso: 'todos', produce: 'image/*' }, ({ usuario, req, res }) => descargar(usuario, String(req.params.id), res));
export default m;
