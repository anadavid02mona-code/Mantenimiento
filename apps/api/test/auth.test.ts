import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { crearEnlace } from '../src/modulos/auth/auth.servicio';
import { CLAVE, crearUsuario, entrar, limpiar, prisma } from './ayudas';

const login = (clave: string, correo = 'ana@prueba.co') => request(app).post('/api/auth/login').send({ correo, clave });
beforeEach(async () => { await limpiar(); await crearUsuario('ana', 'TECNICO'); });

describe('inicio de sesión', () => {
  it('en la web el token de renovación solo viaja en una cookie httpOnly', async () => {
    const r = await login(CLAVE);
    expect(r.status).toBe(201);
    expect(r.body.renovacion).toBeUndefined();
    expect(JSON.stringify(r.body)).not.toContain('argon2');
    expect(r.headers['set-cookie']![0]).toMatch(/renovacion=.+HttpOnly; SameSite=Strict/);
  });
  it('responde igual si falla la clave o si el correo no existe', async () => {
    const [a, b] = [await login('mala'), await login('mala', 'nadie@prueba.co')];
    expect(a.status).toBe(401);
    expect(a.body).toEqual(b.body);
  });
  it('bloquea la cuenta tras 5 intentos fallidos, aunque luego la clave sea correcta', async () => {
    for (let i = 0; i < 5; i++) await login('mala');
    expect((await login(CLAVE)).status).toBe(429);
  });
  it('un usuario inactivo no entra y pierde la sesión que tenía', async () => {
    const c = await entrar('ana@prueba.co');
    await prisma.usuario.update({ where: { id: c.id }, data: { activo: false } });
    expect((await c.get('/auth/perfil')).status).toBe(401);
    expect((await login(CLAVE)).status).toBe(401);
  });
});

describe('sesiones', () => {
  const renovar = (renovacion: string) => request(app).post('/api/auth/renovar').set('X-Cliente', 'movil').send({ renovacion });
  it('rota el token y al salir deja de servir de inmediato', async () => {
    const c = await entrar('ana@prueba.co');
    const r = await renovar(c.renovacion);
    expect(r.body.renovacion).not.toBe(c.renovacion);
    await request(app).post('/api/auth/salir').set('X-Cliente', 'movil').send({ renovacion: r.body.renovacion });
    expect((await c.get('/auth/perfil')).status).toBe(401);
    expect((await renovar(r.body.renovacion)).status).toBe(401);
  });
  it('un móvil que perdió la respuesta puede reintentar, pero un token viejo cierra la sesión', async () => {
    const c = await entrar('ana@prueba.co');
    await renovar(c.renovacion);
    expect((await renovar(c.renovacion)).body.renovacion).toBeTruthy();
    await prisma.sesion.updateMany({ data: { rotadoEn: new Date(Date.now() - 2 * 86_400_000) } });
    expect((await renovar(c.renovacion)).status).toBe(401);
    expect((await c.get('/auth/perfil')).status).toBe(401);
  });
});

describe('contraseñas', () => {
  it('el enlace de recuperación sirve una sola vez y cierra las demás sesiones', async () => {
    const c = await entrar('ana@prueba.co');
    const token = (await crearEnlace(c.id)).split('#')[1];
    const usar = () => request(app).post('/api/auth/restablecer').send({ token, clave: 'Nueva-clave-99' });
    expect((await usar()).status).toBe(200);
    expect((await usar()).status).toBe(422);
    expect((await c.get('/auth/perfil')).status).toBe(401);
    expect((await login('Nueva-clave-99')).status).toBe(201);
  });
  it('no revela si un correo está registrado', async () => {
    const pedir = (correo: string) => request(app).post('/api/auth/recuperar').send({ correo });
    expect((await pedir('ana@prueba.co')).body).toEqual((await pedir('nadie@prueba.co')).body);
  });
  it('exige la clave actual para cambiarla', async () => {
    const c = await entrar('ana@prueba.co');
    expect((await c.put('/auth/clave').send({ claveActual: 'otra', claveNueva: 'Nueva-clave-99' })).status).toBe(422);
    expect((await c.put('/auth/clave').send({ claveActual: CLAVE, claveNueva: 'Nueva-clave-99' })).status).toBe(200);
  });
});
