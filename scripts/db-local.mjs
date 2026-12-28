// PostgreSQL local del proyecto, en el puerto 5433 y con datos en .pgdata.
// No usa ni modifica otro PostgreSQL instalado. Solo para desarrollo y pruebas.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const datos = resolve(import.meta.dirname, '..', '.pgdata');
const puerto = '5433';
const bases = ['mantenimiento', 'mantenimiento_test'];

function carpetaBin() {
  if (process.env.PG_BIN) return process.env.PG_BIN;
  const raiz = 'C:/Program Files/PostgreSQL';
  if (process.platform === 'win32' && existsSync(raiz)) {
    const v = readdirSync(raiz).filter((d) => /^\d+$/.test(d)).sort((a, b) => b - a)[0];
    if (v) return join(raiz, v, 'bin');
  }
  return '';
}
const bin = (n) => (carpetaBin() ? join(carpetaBin(), n) : n);
const correr = (n, args) => execFileSync(bin(n), args, { stdio: 'ignore' });

if (process.argv[2] === 'stop') {
  correr('pg_ctl', ['-D', datos, 'stop', '-m', 'fast']);
  console.log('PostgreSQL local detenido');
} else {
  if (!existsSync(datos)) correr('initdb', ['-D', datos, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--no-locale']);
  if (spawnSync(bin('pg_ctl'), ['-D', datos, 'status']).status !== 0) {
    correr('pg_ctl', ['-D', datos, '-l', join(datos, 'servidor.log'), '-w', '-o', `-p ${puerto} -c listen_addresses=127.0.0.1`, 'start']);
  }
  for (const b of bases) spawnSync(bin('createdb'), ['-h', '127.0.0.1', '-p', puerto, '-U', 'postgres', b], { stdio: 'ignore' });
  console.log(`PostgreSQL local listo en 127.0.0.1:${puerto} (${bases.join(', ')})`);
}
