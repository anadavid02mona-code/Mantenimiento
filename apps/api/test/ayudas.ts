import { aISO, hoyColombia, sumarDias, type Rol } from '@mantenimiento/shared';
import request from 'supertest';
import { app } from '../src/app';
import { hashClave } from '../src/modulos/auth/auth.servicio';
import { prisma } from '../src/nucleo/prisma';

export { prisma };
export const CLAVE = 'Prueba-12345';
let hash: string;
export const enDias = (n: number) => aISO(sumarDias(hoyColombia(), n));
export const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

export async function limpiar() {
  const t = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${t.map((x) => `"${x.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);
}

/** Inicia sesión como cliente nativo y devuelve funciones para llamar a la API con ese usuario. */
export async function entrar(correo: string, clave = CLAVE) {
  const r = await request(app).post('/api/auth/login').set('X-Cliente', 'movil').send({ correo, clave });
  if (r.status !== 201) throw new Error(`Login de ${correo}: ${r.status} ${r.text}`);
  const con = (m: 'get' | 'post' | 'put' | 'delete') => (ruta: string) => request(app)[m](`/api${ruta}`).set('Authorization', `Bearer ${r.body.acceso}`);
  return { id: r.body.usuario.id as number, renovacion: r.body.renovacion as string, acceso: r.body.acceso as string, get: con('get'), post: con('post'), put: con('put'), borrar: con('delete') };
}
export type Cliente = Awaited<ReturnType<typeof entrar>>;

export async function crearUsuario(nombre: string, rol: Rol, areaId?: number) {
  hash ??= await hashClave(CLAVE);
  return prisma.usuario.create({ data: { nombre, correo: `${nombre}@prueba.co`, rol, areaId, claveHash: hash } });
}

/** Escenario mínimo: dos sedes, un equipo por área y un usuario de cada rol (más un segundo técnico). */
export async function escenario() {
  await limpiar();
  const sede = await prisma.sede.create({ data: { nombre: 'Central', ciudad: 'Cali', areas: { create: [{ nombre: 'Ventas' }, { nombre: 'Bodega' }] } }, include: { areas: { orderBy: { id: 'asc' } } } });
  const [ventas, bodega] = sede.areas as unknown as [{ id: number }, { id: number }];
  const tipo = await prisma.tipoEquipo.create({ data: { nombre: 'Portátil' } });
  await Promise.all([['admin', 'ADMINISTRADOR'], ['supervisor', 'SUPERVISOR'], ['tecnico', 'TECNICO'], ['tecnico2', 'TECNICO'], ['usuario', 'USUARIO', ventas.id]].map(([n, r, a]) => crearUsuario(n as string, r as Rol, a as number)));
  const base = { tipoId: tipo.id, marca: 'Dell', modelo: 'Latitude' };
  const equipo = await prisma.equipo.create({ data: { ...base, codigo: 'PC-1', serial: 'S-1', areaId: ventas.id } });
  const ajeno = await prisma.equipo.create({ data: { ...base, codigo: 'PC-2', serial: 'S-2', areaId: bodega.id } });
  const [admin, supervisor, tecnico, tecnico2, usuario] = await Promise.all(['admin', 'supervisor', 'tecnico', 'tecnico2', 'usuario'].map((n) => entrar(`${n}@prueba.co`))) as [Cliente, Cliente, Cliente, Cliente, Cliente];
  return { sede, ventas, bodega, tipo, equipo, ajeno, admin, supervisor, tecnico, tecnico2, usuario };
}
export type Escenario = Awaited<ReturnType<typeof escenario>>;

export async function ordenEn(e: Escenario, estado: 'ASIGNADA' | 'EN_PROCESO') {
  const r = await e.admin.post('/ordenes').send({ tipo: 'CORRECTIVO', titulo: 'Falla de prueba', descripcion: 'No enciende', equipoId: e.equipo.id, tecnicoId: e.tecnico.id });
  if (estado === 'EN_PROCESO') await e.tecnico.post(`/ordenes/${r.body.id}/estado`).send({ estado });
  return r.body.id as number;
}
