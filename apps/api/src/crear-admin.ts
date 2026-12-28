// Crea el primer administrador y muestra un enlace de un solo uso para definir su contraseña.
// Uso: npm run admin -w @mantenimiento/api -- correo@dominio.com "Nombre Apellido"
import { usuarioEsquema } from '@mantenimiento/shared';
import { randomBytes } from 'node:crypto';
import { crearEnlace, hashClave } from './modulos/auth/auth.servicio';
import { prisma } from './nucleo/prisma';

const r = usuarioEsquema.safeParse({ correo: process.argv[2], nombre: process.argv[3], rol: 'ADMINISTRADOR' });
if (!r.success) {
  console.error('Uso: crear-admin <correo> "<nombre>"');
  process.exit(1);
}
const { correo, nombre } = r.data;
const u = await prisma.usuario.upsert({
  where: { correo }, update: { rol: 'ADMINISTRADOR', activo: true },
  create: { correo, nombre, rol: 'ADMINISTRADOR', claveHash: await hashClave(randomBytes(32).toString('hex')) },
});
console.info(`Administrador listo: ${u.correo}\nAbra este enlace para definir la contraseña (vence en 1 hora):\n${await crearEnlace(u.id)}`);
await prisma.$disconnect();
