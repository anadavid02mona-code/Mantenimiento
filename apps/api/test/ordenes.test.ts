import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { PNG, escenario, ordenEn, prisma, type Cliente, type Escenario } from './ayudas';

let e: Escenario;
beforeEach(async () => { e = await escenario(); });
const estado = (c: Cliente, id: number, estado: string, comentario?: string) => c.post(`/ordenes/${id}/estado`).send({ estado, comentario });
const firma = { recibidoPor: 'Persona Prueba', imagen: `data:image/png;base64,${PNG}` };

async function terminar(id: number) {
  await e.tecnico.put(`/ordenes/${id}/trabajo`).send({ diagnostico: 'Fuente dañada', costoManoObra: 50000 });
  await e.tecnico.post(`/ordenes/${id}/actividades`).send({ descripcion: 'Cambio de fuente', minutos: 30 });
  return estado(e.tecnico, id, 'FINALIZADA');
}

describe('transiciones', () => {
  it('recorre el flujo completo y registra quién hizo cada cambio', async () => {
    const id = await ordenEn(e, 'EN_PROCESO');
    expect((await e.admin.get(`/equipos/${e.equipo.id}`)).body.estado).toBe('EN_MANTENIMIENTO');
    expect((await terminar(id)).status).toBe(201);
    expect((await e.admin.get(`/equipos/${e.equipo.id}`)).body.estado).toBe('OPERATIVO');
    expect((await estado(e.admin, id, 'CERRADA')).status).toBe(409); // falta la firma
    await e.tecnico.post(`/ordenes/${id}/firma`).send(firma);
    const r = await estado(e.admin, id, 'CERRADA');
    expect(r.body.historial.map((h: { hacia: string; usuario: { nombre: string } }) => [h.hacia, h.usuario.nombre])).toEqual([
      ['PENDIENTE', 'admin'], ['ASIGNADA', 'admin'], ['EN_PROCESO', 'tecnico'], ['FINALIZADA', 'tecnico'], ['CERRADA', 'admin'],
    ]);
  });
  it('impide saltos, retrocesos y cambios sin permiso', async () => {
    const id = await ordenEn(e, 'ASIGNADA');
    expect((await estado(e.tecnico, id, 'FINALIZADA')).status).toBe(409);
    expect((await estado(e.tecnico, id, 'CANCELADA', 'no quiero')).status).toBe(403);
    expect((await estado(e.admin, id, 'PENDIENTE')).status).toBe(409);
    expect((await estado(e.admin, id, 'CANCELADA')).status).toBe(422); // falta el motivo
    expect((await estado(e.admin, id, 'CANCELADA', 'Repetida')).status).toBe(201);
    expect((await estado(e.tecnico, id, 'EN_PROCESO')).status).toBe(409);
  });
  it('dos cierres simultáneos: solo uno se aplica', async () => {
    const id = await ordenEn(e, 'ASIGNADA');
    const r = await Promise.all([estado(e.tecnico, id, 'EN_PROCESO'), estado(e.tecnico, id, 'EN_PROCESO')]);
    expect(r.map((x) => x.status).sort()).toEqual([201, 409]);
    expect(await prisma.historialOrden.count({ where: { ordenId: id, hacia: 'EN_PROCESO' } })).toBe(1);
  });
  it('al reabrir se retira la firma, porque el trabajo cambia', async () => {
    const id = await ordenEn(e, 'EN_PROCESO');
    await terminar(id);
    await e.tecnico.post(`/ordenes/${id}/firma`).send(firma);
    const r = await estado(e.admin, id, 'EN_PROCESO', 'Volvió a fallar');
    expect(r.body.firma).toBeNull();
    expect(r.body.finalizadaEn).toBeNull();
  });
  it('fuera de trabajo no se puede registrar nada', async () => {
    const id = await ordenEn(e, 'ASIGNADA');
    expect((await e.tecnico.post(`/ordenes/${id}/actividades`).send({ descripcion: 'Trabajo', minutos: 5 })).status).toBe(409);
  });
});

it('no finaliza sin responder los puntos obligatorios de la lista de chequeo', async () => {
  const p = (await e.admin.post('/checklists').send({ nombre: 'Revisión', tipoEquipoId: e.tipo.id, items: [{ texto: 'Limpieza', obligatorio: true }, { texto: 'Etiqueta', obligatorio: false }] })).body;
  const id = (await e.admin.post('/ordenes').send({ tipo: 'PREVENTIVO', titulo: 'Preventivo', descripcion: 'Revisión general', equipoId: e.equipo.id, tecnicoId: e.tecnico.id })).body.id;
  await estado(e.tecnico, id, 'EN_PROCESO');
  const r = await terminar(id);
  expect(r.status).toBe(409);
  expect(r.body.mensaje).toContain('1 punto(s)');
  await e.tecnico.put(`/ordenes/${id}/checklist`).send({ respuestas: [{ itemId: p.items[0].id, cumple: false, observacion: 'Muy sucio' }] });
  expect((await estado(e.tecnico, id, 'FINALIZADA')).status).toBe(201);
  // cambiar después la plantilla no altera lo que se revisó
  await e.admin.put(`/checklists/${p.id}`).send({ nombre: 'Revisión', tipoEquipoId: e.tipo.id, items: [{ id: p.items[0].id, texto: 'Otro texto', obligatorio: true }] });
  const items = (await e.tecnico.get(`/ordenes/${id}`)).body.checklist.items;
  expect(items.find((i: { itemId: number }) => i.itemId === p.items[0].id)).toMatchObject({ texto: 'Limpieza', cumple: false });
});

it('la cola sin conexión puede reenviar una petición sin aplicarla dos veces', async () => {
  const id = await ordenEn(e, 'EN_PROCESO');
  const clave = randomUUID();
  const enviar = () => e.tecnico.post(`/ordenes/${id}/actividades`).set('Idempotency-Key', clave).send({ descripcion: 'Limpieza', minutos: 10 });
  const [a, b] = [await enviar(), await enviar()];
  expect([a.status, b.status]).toEqual([201, 201]);
  expect(b.body).toEqual(a.body);
  expect(await prisma.actividadOrden.count({ where: { ordenId: id } })).toBe(1);
  expect((await e.tecnico.post(`/ordenes/${id}/estado`).set('Idempotency-Key', clave).send({ estado: 'FINALIZADA' })).status).toBe(422);
});
