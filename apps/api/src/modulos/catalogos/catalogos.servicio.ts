import type { areaEsquema, sedeEsquema, tipoEquipoEsquema } from '@mantenimiento/shared';
import type { z } from 'zod';
import { auditar } from '../../nucleo/auditar';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import * as repo from './catalogos.repositorio';

export type Entidad = 'sede' | 'area' | 'tipo';
type Datos = { sede: z.output<typeof sedeEsquema>; area: z.output<typeof areaEsquema>; tipo: z.output<typeof tipoEquipoEsquema> };
export { areas, sedes, tipos } from './catalogos.repositorio';

export async function crear<E extends Entidad>(quien: UsuarioSesion, entidad: E, datos: Datos[E]) {
  const r = await (repo.crear[entidad] as (d: Datos[E]) => Promise<{ id: number }>)(datos);
  await auditar(quien.id, 'CREAR', entidad, r.id, { nombre: datos.nombre });
  return r;
}
export async function actualizar<E extends Entidad>(quien: UsuarioSesion, entidad: E, id: number, datos: Datos[E]) {
  const r = await (repo.actualizar[entidad] as (i: number, d: Datos[E]) => Promise<{ id: number }>)(id, datos);
  await auditar(quien.id, 'ACTUALIZAR', entidad, id, { nombre: datos.nombre });
  return r;
}
export async function eliminar(quien: UsuarioSesion, entidad: Entidad, id: number) {
  const r = await repo.eliminar[entidad](id);
  await auditar(quien.id, 'ELIMINAR', entidad, id, { nombre: r.nombre });
}
