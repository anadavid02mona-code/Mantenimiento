import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';

export const WEB = process.env.WEB ?? 'http://localhost:5173';
/** Cuentas de demostración locales, creadas por `npm run db:seed`. */
export const claves = Object.fromEntries(readFileSync('apps/api/credenciales-demo.txt', 'utf8').split('\n').filter((l) => l.includes('@')).map((l) => { const [rol, correo, clave] = l.trim().split(/\s+/); return [rol, { correo, clave }]; }));

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
/** Sirve la versión de navegador del móvil, que solo se usa para probar. */
export function servir(carpeta, puerto) {
  const s = createServer(async (q, r) => {
    const ruta = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const leer = (f) => readFile(join(carpeta, f)).then((b) => [b, extname(f)]);
    const [b, ext] = await leer(ruta === '/' ? 'index.html' : ruta).catch(() => leer('index.html'));
    r.writeHead(200, { 'Content-Type': TIPOS[ext] ?? 'application/octet-stream' }).end(b);
  });
  return new Promise((ok) => s.listen(puerto, () => ok(s)));
}
let n = 0;
export const paso = (t) => console.log(`${String(++n).padStart(2)}. ${t}`);
export function verificar(condicion, texto) { if (!condicion) throw new Error(`FALLÓ: ${texto}`); console.log(`    ✓ ${texto}`); }
export async function entrar(p, rol) {
  await p.getByLabel('Correo').fill(claves[rol].correo);
  await p.getByLabel('Contraseña', { exact: true }).fill(claves[rol].clave);
  await p.getByRole('button', { name: 'Entrar' }).click();
}
