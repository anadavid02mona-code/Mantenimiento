// Recorrido de la aplicación de escritorio real (Electron) contra la API local.
// Requiere la API en marcha y el escritorio compilado. Para probar el instalado: EJECUTABLE=ruta\Mantenimiento.exe
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';
import { claves, entrar, paso, verificar } from './apoyo.mjs';

const CAPTURAS = process.env.CAPTURAS ?? 'e2e/capturas';
mkdirSync(CAPTURAS, { recursive: true });
const datos = mkdtempSync(join(tmpdir(), 'mantenimiento-e2e-'));
const API = process.env.API ?? 'http://localhost:4000';
const abrir = async () => {
  const app = await _electron.launch({
    ...(process.env.EJECUTABLE ? { executablePath: process.env.EJECUTABLE, args: [] } : { args: ['apps/desktop'] }),
    env: { ...process.env, MANTENIMIENTO_API: API, MANTENIMIENTO_DATOS: datos },
  });
  const p = await app.firstWindow();
  p.setDefaultTimeout(15_000);
  p.on('pageerror', (e) => errores.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  return [app, p];
};
const errores = [];
let [app, p] = await abrir();
try {
  paso('La ventana está aislada del sistema');
  verificar(await p.evaluate(() => typeof window.require === 'undefined' && typeof window.process === 'undefined'), 'la ventana no tiene acceso a Node');
  verificar(await p.evaluate(async () => { const r = await window.escritorio.pedir('GET', 'https://example.com/'); return !r.ok; }), 'solo se aceptan rutas de la API');

  paso('Entra el administrador');
  await entrar(p, 'ADMINISTRADOR');
  await p.getByRole('heading', { name: 'Este computador', exact: true }).waitFor();
  await p.screenshot({ path: `${CAPTURAS}/escritorio-inicio.png` });

  paso('Con autorización, detecta este computador');
  await p.getByRole('button', { name: 'Permitir y detectar' }).click();
  await p.getByRole('heading', { name: 'Características detectadas' }).waitFor({ timeout: 40_000 });
  if (await p.getByLabel(/Código interno/).count()) {
    await p.getByLabel(/Código interno/).fill(`PC-${Date.now().toString(36).toUpperCase()}`);
    await p.getByLabel(/^Tipo/).selectOption({ index: 1 });
    await p.getByLabel(/^Área/).selectOption({ index: 1 });
    await p.getByRole('button', { name: 'Registrar equipo' }).click();
  } else if (await p.getByRole('button', { name: 'Actualizar inventario' }).count()) await p.getByRole('button', { name: 'Actualizar inventario' }).click();
  await p.getByText('El inventario está al día con este computador.').waitFor();
  verificar(true, 'el equipo quedó registrado y al día');
  await p.screenshot({ path: `${CAPTURAS}/escritorio-deteccion.png` });
  await p.getByRole('link', { name: 'Ver equipo y hoja de vida' }).click();
  await p.getByRole('heading', { name: /PC-/ }).first().waitFor();

  paso('Gestiona equipos y órdenes');
  await p.getByRole('link', { name: 'Equipos', exact: true }).first().click();
  await p.getByText('EQ-004').first().waitFor();
  await p.screenshot({ path: `${CAPTURAS}/escritorio-equipos.png` });
  await p.getByRole('link', { name: 'Órdenes', exact: true }).first().click();
  await p.getByRole('row').nth(1).getByRole('link').first().click();
  await p.getByRole('heading', { name: /OT-/ }).first().waitFor();
  await p.screenshot({ path: `${CAPTURAS}/escritorio-orden.png` });

  paso('La sesión se conserva cifrada al cerrar y abrir');
  await app.close();
  const token = readFileSync(join(datos, 'sesion.bin'));
  verificar(token.length > 0 && !token.includes(claves.ADMINISTRADOR.correo), `sesión cifrada en disco (${token.length} bytes, archivos: ${readdirSync(datos).filter((f) => f.startsWith('sesion')).join(', ')})`);
  [app, p] = await abrir();
  await p.getByRole('heading', { name: 'Este computador', exact: true }).waitFor();
  verificar(true, 'entra sin volver a pedir la contraseña');
  await p.getByRole('button', { name: 'Cerrar sesión' }).click();
  await p.getByLabel('Correo').waitFor();
  verificar(!readdirSync(datos).includes('sesion.bin'), 'al salir se borra la sesión guardada');
  verificar(errores.length === 0, `sin errores en la ventana${errores.length ? `: ${errores.join(' | ')}` : ''}`);
  console.log('\nRecorrido de escritorio correcto.');
} catch (e) {
  await p.screenshot({ path: `${CAPTURAS}/fallo-escritorio.png` }).catch(() => {});
  console.error(e.message, errores);
  process.exitCode = 1;
} finally {
  await app.close().catch(() => {});
  rmSync(datos, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
