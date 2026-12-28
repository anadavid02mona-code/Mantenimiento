// Genera los PNG de móvil y escritorio a partir del icono SVG de la web. Requiere Microsoft Edge o Chrome.
import { chromium } from 'playwright-core';
import { mkdir, readFile } from 'node:fs/promises';

const svg = await readFile('apps/web/public/icono.svg', 'utf8');
const navegador = await chromium.launch({ channel: process.env.NAVEGADOR ?? 'msedge' });
const p = await navegador.newPage();
const pintar = async (contenido, lado, ruta) => {
  await p.setViewportSize({ width: lado, height: lado });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${lado}px;height:${lado}px}</style>${contenido}`);
  await p.screenshot({ path: ruta, omitBackground: true });
};
await mkdir('apps/desktop/recursos', { recursive: true });
const cuadrado = svg.replace('rx="14" ', '');
const frente = svg.replace(/<rect width="64"[^>]*>/, '').replace('viewBox="0 0 64 64"', 'viewBox="-24 -24 112 112"');
await pintar(cuadrado, 1024, 'apps/mobile/assets/icono.png');
await pintar(frente, 1024, 'apps/mobile/assets/icono-frente.png');
await pintar(svg, 512, 'apps/desktop/recursos/icono.png');
await navegador.close();
