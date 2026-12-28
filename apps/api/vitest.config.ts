import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';
import { PROCESOS } from './test/bases';

export default defineConfig({
  test: {
    globalSetup: './test/preparar.ts', setupFiles: './test/entorno.ts', pool: 'forks', poolOptions: { forks: { minForks: 1, maxForks: PROCESOS } }, testTimeout: 15_000, hookTimeout: 15_000,
    env: { NODE_ENV: 'test', JWT_SECRETO: 'solo-para-pruebas-automaticas-0123456789', UPLOADS_DIR: join(tmpdir(), 'mantenimiento-pruebas') },
  },
});
