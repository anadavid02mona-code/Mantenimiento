import { expect, it } from 'vitest';
import { deISO } from '@mantenimiento/shared';
import { inicioDia } from '../src/modulos/ordenes/ordenes.repositorio';
import { PNG, enDias, escenario, prisma } from './ayudas';

/** Recorrido de extremo a extremo a través de la API, con las mismas llamadas que hace cada cliente. */
it('de la falla reportada al cierre, visible para todos', async () => {
  const { admin, tecnico, usuario, equipo } = await escenario();
  // Web: el usuario reporta y el administrador convierte y asigna
  const s = await usuario.post('/solicitudes').send({ equipoId: equipo.id, titulo: 'No enciende', descripcion: 'No da señal de vida' });
  const o = await admin.post(`/solicitudes/${s.body.id}/convertir`).send({ prioridad: 'ALTA', tecnicoId: tecnico.id, fechaLimite: enDias(3) });
  expect(o.status).toBe(201);
  expect((await admin.post(`/solicitudes/${s.body.id}/convertir`).send({})).status).toBe(409);
  const id = o.body.id;
  // Móvil: el técnico la descarga, escanea el QR y la atiende
  expect((await tecnico.get('/ordenes/para-trabajar')).body.map((x: { id: number }) => x.id)).toEqual([id]);
  expect((await tecnico.get(`/equipos/qr/${equipo.qrToken}`)).body.codigo).toBe('PC-1');
  await tecnico.post(`/ordenes/${id}/estado`).send({ estado: 'EN_PROCESO' });
  await tecnico.put(`/ordenes/${id}/trabajo`).send({ diagnostico: 'Batería agotada', costoManoObra: 40000 });
  await tecnico.post(`/ordenes/${id}/actividades`).send({ descripcion: 'Cambio de batería', minutos: 20 });
  expect((await tecnico.post(`/ordenes/${id}/evidencias`).attach('archivo', Buffer.from(PNG, 'base64'), 'foto.png')).status).toBe(201);
  await tecnico.post(`/ordenes/${id}/firma`).send({ recibidoPor: 'Usuario Prueba', imagen: `data:image/png;base64,${PNG}` });
  expect((await tecnico.post(`/ordenes/${id}/estado`).send({ estado: 'FINALIZADA' })).status).toBe(201);
  // Web: el administrador cierra; todos ven lo mismo
  expect((await admin.post(`/ordenes/${id}/estado`).send({ estado: 'CERRADA' })).status).toBe(201);
  expect((await usuario.get('/solicitudes')).body.datos[0].orden.estado).toBe('CERRADA');
  expect((await admin.get(`/equipos/${equipo.id}/hoja-de-vida`)).body.resumen).toMatchObject({ total: 1, correctivos: 1, costoTotal: 40000 });
  const t = (await admin.get('/tablero')).body;
  expect(t).toMatchObject({ abiertas: 0, vencidas: 0, costo: 40000, equipos: { total: 2, operativos: 2 } });
  expect(t.porEstado).toEqual([{ estado: 'CERRADA', total: 1 }]);
  expect(t.masFallas[0]).toMatchObject({ codigo: 'PC-1', fallas: 1 });

  // Reportes
  const pdf = await usuario.get(`/reportes/ordenes/${id}`).buffer().parse((r, cb) => { const p: Buffer[] = []; r.on('data', (d) => p.push(d)).on('end', () => cb(null, Buffer.concat(p))); });
  expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');
  for (const formato of ['pdf', 'xlsx']) for (const r of ['ordenes', 'equipos', 'repuestos']) expect((await admin.get(`/reportes/${r}?formato=${formato}`)).status).toBe(200);
  // Un equipo con historial no se elimina
  expect((await admin.borrar(`/equipos/${equipo.id}`)).status).toBe(409);
});

it('el escritorio registra el computador detectado y luego lo actualiza', async () => {
  const { tecnico, tipo, ventas } = await escenario();
  const pc = { serial: 'ABC-9', marca: 'HP', modelo: 'ProBook', cpu: 'i5', ramGb: 8, discoGb: 256, sistemaOperativo: 'Windows 11' };
  expect((await tecnico.post('/equipos/detectado').send(pc)).body.campos).toHaveProperty('codigo');
  expect((await tecnico.post('/equipos/detectado').send({ ...pc, codigo: 'pc-9', tipoId: tipo.id, areaId: ventas.id })).body.creado).toBe(true);
  const r = await tecnico.post('/equipos/detectado').send({ ...pc, serial: 'abc-9', ramGb: 16 });
  expect(r.body).toMatchObject({ creado: false, equipo: { codigo: 'PC-9', ramGb: 16 } });
});

it('el tablero cuenta los días de Colombia sin importar la zona horaria de la base', async () => {
  const { admin, tecnico, equipo } = await escenario();
  const base = { titulo: 'Falla', descripcion: 'Falla', equipoId: equipo.id, tecnicoId: tecnico.id };
  const medianoche = inicioDia(enDias(0)).getTime();
  await prisma.orden.createMany({ data: [
    { ...base, tipo: 'CORRECTIVO', estado: 'ASIGNADA', fechaLimite: deISO(enDias(-1)), creadaEn: new Date(medianoche - 60_000) }, // ayer a las 23:59
    { ...base, tipo: 'CORRECTIVO', estado: 'ASIGNADA', fechaLimite: deISO(enDias(0)), creadaEn: new Date(medianoche + 60_000) }, // hoy a las 00:01
  ] });
  const t = (await admin.get(`/tablero?desde=${enDias(0)}&hasta=${enDias(0)}`)).body;
  expect(t.vencidas).toBe(1); // vence hoy ≠ vencida
  expect(t.vencidasLista).toHaveLength(1);
  expect(t.porEstado).toEqual([{ estado: 'ASIGNADA', total: 1 }]);
});
