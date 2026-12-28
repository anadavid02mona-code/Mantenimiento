// Genera la versión de navegador del móvil, apuntando a la API local. Solo sirve para las pruebas.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const r = spawnSync('npx expo export --platform web --output-dir dist', { shell: true, stdio: 'inherit', cwd: resolve(import.meta.dirname, '../apps/mobile'), env: { ...process.env, EXPO_PUBLIC_API_URL: process.env.API ?? 'http://localhost:4000' } });
process.exit(r.status ?? 1);
