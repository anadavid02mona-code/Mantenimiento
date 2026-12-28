import type { plantillaEsquema } from '@mantenimiento/shared';
import type { z } from 'zod';
import { auditar } from '../../nucleo/auditar';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { noEncontrado } from '../../nucleo/errores';
import { prisma } from '../../nucleo/prisma';
import * as repo from './checklists.repositorio';

type Datos = z.output<typeof plantillaEsquema>;
export { listar } from './checklists.repositorio';

export const crear = (u: UsuarioSesion, { items, ...datos }: Datos) => prisma.$transaction(async (tx) => {
  const p = await tx.plantillaChecklist.create({
    data: { ...datos, items: { create: items.map(({ texto, obligatorio }, posicion) => ({ texto, obligatorio, posicion })) } },
  });
  await auditar(u.id, 'CREAR', 'plantilla', p.id, { nombre: p.nombre }, tx);
  return repo.conItems(p.id, tx);
});

/** Un punto ya respondido no se reescribe: se retira y se crea otro, para que las órdenes viejas conserven lo que se revisó. */
export const actualizar = (u: UsuarioSesion, id: number, { items, ...datos }: Datos) => prisma.$transaction(async (tx) => {
  const actual = await repo.obtener(id, tx);
  if (!actual) throw noEncontrado('Plantilla');
  await tx.plantillaChecklist.update({ where: { id }, data: datos });
  const conservados = new Set<number>();
  for (const [posicion, i] of items.entries()) {
    const previo = actual.items.find((x) => x.id === i.id);
    if (previo && (previo.texto === i.texto || !previo._count.respuestas)) {
      conservados.add(previo.id);
      await tx.itemChecklist.update({ where: { id: previo.id }, data: { texto: i.texto, obligatorio: i.obligatorio, posicion, activo: true } });
    } else {
      await tx.itemChecklist.create({ data: { plantillaId: id, texto: i.texto, obligatorio: i.obligatorio, posicion } });
    }
  }
  await tx.itemChecklist.updateMany({ where: { id: { in: actual.items.map((x) => x.id).filter((x) => !conservados.has(x)) } }, data: { activo: false } });
  await auditar(u.id, 'ACTUALIZAR', 'plantilla', id, { nombre: datos.nombre }, tx);
  return repo.conItems(id, tx);
});
