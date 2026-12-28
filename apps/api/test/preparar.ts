import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { PROCESOS, urlDePruebas } from './bases';

/** Crea (si faltan) las bases de prueba y les aplica las migraciones reales. */
export default async function () {
  await Promise.all(Array.from({ length: PROCESOS }, (_, i) =>
    promisify(exec)('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: urlDePruebas(i + 1) } })));
}
