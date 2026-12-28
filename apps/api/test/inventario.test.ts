import { beforeEach, expect, it } from 'vitest';
import { escenario, ordenEn, prisma, type Escenario } from './ayudas';

let e: Escenario, id: number, repuestoId: number;
const existencias = async () => (await prisma.repuesto.findUniqueOrThrow({ where: { id: repuestoId } })).existencias;
const usar = (cantidad: number, ruta = '') => e.tecnico.post(`/ordenes/${id}/repuestos${ruta}`).send({ repuestoId, cantidad });

beforeEach(async () => {
  e = await escenario();
  id = await ordenEn(e, 'EN_PROCESO');
  repuestoId = (await e.admin.post('/repuestos').send({ codigo: 'ssd', nombre: 'Disco', stockMinimo: 2, costoUnitario: 1000 })).body.id;
  await e.admin.post(`/repuestos/${repuestoId}/movimientos`).send({ tipo: 'ENTRADA', cantidad: 5, motivo: 'Compra' });
});

it('descuenta al usar, suma el costo y avisa una vez al llegar al mínimo', async () => {
  const r = await usar(3);
  expect(r.body.costoRepuestos).toBe(3000);
  expect(await existencias()).toBe(2);
  await usar(1);
  const avisos = (await e.admin.get('/notificaciones')).body.datos.filter((n: { tipo: string }) => n.tipo === 'STOCK');
  expect(avisos).toHaveLength(1);
});
it('sin existencias suficientes no cambia nada', async () => {
  const r = await usar(6);
  expect(r.status).toBe(409);
  expect(await existencias()).toBe(5);
  expect(await prisma.movimientoRepuesto.count({ where: { ordenId: id } })).toBe(0);
});
it('diez técnicos a la vez no gastan más de lo que hay', async () => {
  const r = await Promise.all(Array.from({ length: 10 }, () => usar(1)));
  expect(r.filter((x) => x.status === 201)).toHaveLength(5);
  expect(await existencias()).toBe(0);
});
it('devuelve al costo con que salió y nunca más de lo usado', async () => {
  await usar(2);
  await prisma.repuesto.update({ where: { id: repuestoId }, data: { costoUnitario: 9999 } });
  expect((await usar(3, '/devolver')).status).toBe(409);
  expect((await usar(1, '/devolver')).body.costoRepuestos).toBe(1000);
  expect(await existencias()).toBe(4);
});
it('el saldo de cada movimiento cuadra con las existencias', async () => {
  await usar(2);
  await e.admin.post(`/repuestos/${repuestoId}/movimientos`).send({ tipo: 'AJUSTE', cantidad: 10, motivo: 'Conteo físico' });
  const m = await prisma.movimientoRepuesto.findMany({ where: { repuestoId }, orderBy: { id: 'asc' } });
  expect(m.map((x) => [x.cantidad, x.saldo])).toEqual([[5, 5], [-2, 3], [7, 10]]);
  expect(await existencias()).toBe(10);
});
