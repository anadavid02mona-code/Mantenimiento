import { aISO, deISO } from '@mantenimiento/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { avisarVencimientos } from '../src/modulos/notificaciones/notificaciones.servicio';
import { generarPreventivos } from '../src/modulos/programaciones/programaciones.servicio';
import { enDias, escenario, prisma, type Escenario } from './ayudas';

let e: Escenario;
beforeEach(async () => { e = await escenario(); });
const datos = (extra: object) => ({ nombre: 'Preventivo mensual', descripcion: 'Limpieza general', alcance: 'EQUIPO', equipoId: e.equipo.id, tecnicoId: e.tecnico.id, frecuenciaValor: 1, frecuenciaUnidad: 'MESES', anticipacionDias: 7, proximaFecha: enDias(30), ...extra });
const directa = (extra: object) => prisma.programacion.create({ data: { nombre: 'Plan', descripcion: 'Limpieza', equipoId: e.equipo.id, frecuenciaValor: 1, frecuenciaUnidad: 'MESES', diaAncla: 31, proximaFecha: deISO('2027-01-31'), anticipacionDias: 7, ...extra } });

describe('generación automática', () => {
  it('espera a la ventana de anticipación y entonces crea la orden asignada', async () => {
    await e.admin.post('/programaciones').send(datos({}));
    expect(await prisma.orden.count()).toBe(0);
    await e.admin.post('/programaciones').send(datos({ nombre: 'Otro plan', proximaFecha: enDias(5) }));
    const o = await prisma.orden.findFirstOrThrow();
    expect([o.estado, o.tipo, aISO(o.fechaLimite!)]).toEqual(['ASIGNADA', 'PREVENTIVO', enDias(5)]);
  });
  it('ejecutarla muchas veces y en paralelo no duplica órdenes', async () => {
    await directa({});
    await Promise.all(Array.from({ length: 6 }, () => generarPreventivos(deISO('2027-01-25'))));
    await generarPreventivos(deISO('2027-01-26'));
    expect(await prisma.orden.count()).toBe(1);
  });
  it('avanza conservando el día del mes', async () => {
    await directa({});
    for (const d of ['2027-01-31', '2027-02-28', '2027-03-31']) await generarPreventivos(deISO(d));
    const o = await prisma.orden.findMany({ orderBy: { id: 'asc' } });
    expect(o.map((x) => aISO(x.fechaProgramada!))).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });
  it('tras meses apagado crea una sola orden atrasada', async () => {
    await directa({});
    expect(await generarPreventivos(deISO('2027-06-15'))).toBe(1);
    expect(aISO((await prisma.programacion.findFirstOrThrow()).proximaFecha)).toBe('2027-06-30');
  });
  it('un plan diario no genera una semana de golpe', async () => {
    await directa({ frecuenciaUnidad: 'DIAS' });
    for (let i = 0; i < 4; i++) await generarPreventivos(deISO('2027-01-31'));
    expect(await prisma.orden.count()).toBe(1);
  });
  it('un equipo dado de baja deja de generar', async () => {
    const p = await directa({});
    const eq = (await e.admin.get(`/equipos/${e.equipo.id}`)).body;
    expect((await e.admin.put(`/equipos/${eq.id}`).send({ ...eq, estado: 'DADO_DE_BAJA' })).status).toBe(200);
    expect(await generarPreventivos(deISO('2027-02-01'))).toBe(0);
    expect((await prisma.programacion.findUniqueOrThrow({ where: { id: p.id } })).activa).toBe(false);
  });
});

it('programar un área cubre sus equipos y repetirlo no los duplica', async () => {
  const area = datos({ alcance: 'SEDE', equipoId: null, sedeId: e.sede.id });
  expect((await e.admin.post('/programaciones').send(area)).body.creadas).toBe(2);
  expect((await e.admin.post('/programaciones').send(area)).status).toBe(409);
});

it('los avisos de vencimiento se envían una vez por hito', async () => {
  await prisma.orden.create({ data: { tipo: 'CORRECTIVO', titulo: 'Falla', descripcion: 'Falla', equipoId: e.equipo.id, tecnicoId: e.tecnico.id, estado: 'ASIGNADA', fechaLimite: deISO('2027-01-10') } });
  for (const d of ['2027-01-03', '2027-01-04', '2027-01-05', '2027-01-08', '2027-01-10', '2027-01-11', '2027-01-12']) await avisarVencimientos(deISO(d));
  expect(await prisma.notificacion.count({ where: { usuarioId: e.tecnico.id } })).toBe(4); // 7 días, 3 días, hoy y vencida
});
