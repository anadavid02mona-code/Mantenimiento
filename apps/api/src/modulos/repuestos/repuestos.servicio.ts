import type { TipoMovimiento, movimientoEsquema, repuestoEsquema } from '@mantenimiento/shared';
import type { z } from 'zod';
import { auditar } from '../../nucleo/auditar';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { conflicto, noEncontrado } from '../../nucleo/errores';
import { prisma, type Db } from '../../nucleo/prisma';
import { administradores, crear as notificar } from '../notificaciones/notificaciones.repositorio';
import * as repo from './repuestos.repositorio';

export { listar, movimientos } from './repuestos.repositorio';
type Datos = z.output<typeof repuestoEsquema>;

export async function crear(u: UsuarioSesion, datos: Datos) {
  const r = await repo.crear(datos);
  await auditar(u.id, 'CREAR', 'repuesto', r.id, { codigo: r.codigo });
  return r;
}
export async function actualizar(u: UsuarioSesion, id: number, datos: Datos) {
  const r = await repo.actualizar(id, datos);
  await auditar(u.id, 'ACTUALIZAR', 'repuesto', id, { ...datos });
  return r;
}

/**
 * Único punto que cambia existencias. Siempre dentro de una transacción: el
 * saldo, el movimiento y la orden se guardan juntos o no se guarda nada.
 */
export async function mover(
  db: Db, u: UsuarioSesion, repuestoId: number, tipo: TipoMovimiento, cantidad: number, motivo: string, ordenId?: number,
) {
  const r = await repo.bloquear(repuestoId, db);
  if (!r) throw noEncontrado('Repuesto');
  if (tipo === 'SALIDA' && ordenId && !r.activo) throw conflicto(`${r.nombre} está inactivo`);
  let costoUnitario = r.costoUnitario;
  if (tipo === 'DEVOLUCION' && ordenId) {
    if (cantidad > (await repo.usadosEnOrden(ordenId, repuestoId, db))) throw conflicto('No puede devolver más de lo que usó la orden');
    costoUnitario = (await repo.costoDeSalida(ordenId, repuestoId, db)) ?? costoUnitario;
  }
  const cambio = tipo === 'SALIDA' ? -cantidad : tipo === 'AJUSTE' ? cantidad - r.existencias : cantidad;
  const saldo = r.existencias + cambio;
  if (saldo < 0) throw conflicto(`Existencias insuficientes de ${r.nombre}: hay ${r.existencias}`);
  const m = await repo.guardarMovimiento({ repuestoId, tipo, cantidad: cambio, saldo, costoUnitario, motivo, ordenId, usuarioId: u.id }, db);
  if (cambio < 0 && saldo <= r.stockMinimo && r.existencias > r.stockMinimo) {
    await notificar(await administradores(db), {
      clave: `stock-${r.id}-${m.id}`, tipo: 'STOCK', titulo: 'Repuesto con existencias bajas', mensaje: `${r.nombre} (${r.codigo}): quedan ${saldo}, el mínimo es ${r.stockMinimo}`,
    }, db);
  }
  return m;
}

export const registrarMovimiento = (u: UsuarioSesion, id: number, d: z.output<typeof movimientoEsquema>) =>
  prisma.$transaction(async (tx) => {
    const m = await mover(tx, u, id, d.tipo, d.cantidad, d.motivo);
    await auditar(u.id, `INVENTARIO_${d.tipo}`, 'repuesto', id, { cantidad: m.cantidad, saldo: m.saldo, motivo: d.motivo }, tx);
    return m;
  });
