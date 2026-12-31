import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { rutasDocumentadas } from '../src/nucleo/ruta';
import { escenario, ordenEn, prisma, type Escenario } from './ayudas';

let e: Escenario;
beforeAll(async () => { e = await escenario(); });

it('toda ruta no pública rechaza peticiones sin sesión, y toda ruta con roles rechaza a los demás', async () => {
  const clientes = { ADMINISTRADOR: e.admin, SUPERVISOR: e.supervisor, TECNICO: e.tecnico, USUARIO: e.usuario };
  for (const { metodo, ruta, def } of rutasDocumentadas) {
    if (def.acceso === 'publica') continue;
    const camino = ruta.replace(/:\w+/g, '999999');
    expect((await request(app)[metodo](camino)).status, `${metodo} ${ruta} sin sesión`).toBe(401);
    if (def.acceso === 'todos') continue;
    for (const [rol, c] of Object.entries(clientes)) {
      if (def.acceso.includes(rol as never)) continue;
      const r = await request(app)[metodo](camino).set('Authorization', `Bearer ${c.acceso}`);
      expect(r.status, `${metodo} ${ruta} como ${rol}`).toBe(403);
    }
  }
}, 30_000);

describe('cada quien ve lo suyo', () => {
  it('el usuario solo ve equipos de su área y no puede reportar sobre otros', async () => {
    expect((await e.usuario.get('/equipos')).body.datos.map((x: { codigo: string }) => x.codigo)).toEqual(['PC-1']);
    expect((await e.usuario.get(`/equipos/${e.ajeno.id}`)).status).toBe(404);
    expect((await e.usuario.post('/solicitudes').send({ equipoId: e.ajeno.id, titulo: 'Falla ajena', descripcion: 'No debería poder' })).status).toBe(404);
  });
  it('un técnico no ve ni modifica la orden de otro', async () => {
    const id = await ordenEn(e, 'ASIGNADA');
    expect((await e.tecnico2.get(`/ordenes/${id}`)).status).toBe(404);
    expect((await e.tecnico2.post(`/ordenes/${id}/estado`).send({ estado: 'EN_PROCESO' })).status).toBe(404);
    expect((await e.usuario.get(`/ordenes/${id}`)).status).toBe(404);
  });
  it('el supervisor crea y asigna órdenes, pero no administra cuentas ni sedes', async () => {
    const r = await e.supervisor.post('/ordenes').send({ tipo: 'CORRECTIVO', titulo: 'Creada por supervisor', descripcion: 'No enciende', equipoId: e.ajeno.id });
    expect(r.status).toBe(201);
    expect((await e.supervisor.post(`/ordenes/${r.body.id}/asignar`).send({ tecnicoId: e.tecnico.id })).body.estado).toBe('ASIGNADA');
    const avisos = (await e.tecnico.get('/notificaciones')).body.datos as { ordenId: number }[];
    expect(avisos.some((n) => n.ordenId === r.body.id)).toBe(true);
    expect((await e.supervisor.get('/tablero')).body.equipos.total).toBe(2);
    expect((await e.supervisor.get('/usuarios')).status).toBe(403);
    expect((await e.supervisor.post('/sedes').send({ nombre: 'Otra', ciudad: 'Cali' })).status).toBe(403);
  });
  it('el tablero del usuario no trae costos ni órdenes', async () => {
    const r = await e.usuario.get('/tablero');
    expect(r.body.costo).toBeUndefined();
    expect(r.body.equipos).toBe(1);
  });
  it('nadie se queda sin administradores', async () => {
    const r = await e.admin.put(`/usuarios/${e.admin.id}`).send({ nombre: 'admin', correo: 'admin@prueba.co', rol: 'TECNICO', activo: true });
    expect(r.status).toBe(409);
  });
});

describe('archivos', () => {
  it('rechaza un archivo que dice ser imagen y no lo es', async () => {
    const r = await e.admin.post(`/equipos/${e.equipo.id}/fotos`).attach('archivo', Buffer.from('<script>alert(1)</script>'), { filename: 'foto.png', contentType: 'image/png' });
    expect(r.status).toBe(422);
    expect(await prisma.archivo.count()).toBe(0);
  });
  it('la foto solo la ve quien puede ver el equipo', async () => {
    const png = Buffer.from((await import('./ayudas')).PNG, 'base64');
    const { body } = await e.admin.post(`/equipos/${e.ajeno.id}/fotos`).attach('archivo', png, 'foto.png');
    expect((await e.admin.get(`/archivos/${body.id}`)).headers['content-type']).toBe('image/png');
    expect((await e.usuario.get(`/archivos/${body.id}`)).status).toBe(404);
  });
});

it('la documentación OpenAPI describe todas las rutas', async () => {
  const doc = (await request(app).get('/api/openapi.json')).body;
  const total = Object.values(doc.paths as Record<string, object>).reduce((s, p) => s + Object.keys(p).length, 0);
  expect(total).toBe(rutasDocumentadas.length);
});
