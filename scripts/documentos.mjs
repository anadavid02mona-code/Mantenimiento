// Genera lo que se deriva del código: el diagrama entidad-relación, las imágenes de los diagramas y el script SQL.
// Uso: npm run documentos   (requiere Edge, o Chrome con NAVEGADOR=chrome)
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const dir = 'docs/diagramas';
// 1. Entidad-relación desde schema.prisma: así nunca se desactualiza
const modelos = [...(await readFile('apps/api/prisma/schema.prisma', 'utf8')).matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(([, nombre, cuerpo]) => ({ nombre, tabla: /@@map\("(\w+)"\)/.exec(cuerpo)[1], cuerpo }));
const tabla = Object.fromEntries(modelos.map((m) => [m.nombre, m.tabla]));
const er = ['erDiagram'];
for (const m of modelos) {
  er.push(`  ${m.tabla} {`);
  const relaciones = [];
  const unicas = new Set();
  for (const l of m.cuerpo.split('\n')) {
    const c = /^\s+(\w+)\s+(\w+)(\?|\[\])?(.*)$/.exec(l);
    if (!c) continue;
    const [, campo, tipo, cardinalidad, resto] = c;
    if (/@unique|@id/.test(resto)) unicas.add(campo);
    const fk = /fields: \[(\w+)\]/.exec(resto)?.[1];
    if (fk) relaciones.push({ destino: tabla[tipo], opcional: cardinalidad === '?', fk });
    else if (!tabla[tipo]) er.push(`    ${tipo} ${/@map\("(\w+)"\)/.exec(resto)?.[1] ?? campo}${/@id/.test(resto) ? ' PK' : /@unique/.test(resto) ? ' UK' : ''}`);
  }
  er.push('  }');
  for (const r of relaciones) er.push(`  ${r.destino} ${r.opcional ? '|o' : '||'}--${unicas.has(r.fk) ? 'o|' : 'o{'} ${m.tabla} : "${r.fk.replace(/Id$/, '')}"`);
}
await writeFile(`${dir}/entidad-relacion.mmd`, `${er.join('\n')}\n`);

// 2. Script SQL de creación: las migraciones en orden
const migraciones = (await readdir('apps/api/prisma/migrations', { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const partes = await Promise.all(migraciones.map(async (m) => `-- Migración ${m}\n${(await readFile(`apps/api/prisma/migrations/${m}/migration.sql`, 'utf8')).trim()}\n`));
await writeFile('database/crear-base.sql', `-- Mantenimiento: creación completa de la base de datos (PostgreSQL 14 o superior).\n-- Archivo generado con "npm run documentos" a partir de las migraciones; no lo edite a mano.\n-- Uso: createdb mantenimiento && psql -v ON_ERROR_STOP=1 -d mantenimiento -f database/crear-base.sql\nBEGIN;\n\n${partes.join('\n')}\nCOMMIT;\n`);

// 3. Imágenes
const nav = await chromium.launch({ channel: process.env.NAVEGADOR ?? 'msedge' });
const p = await nav.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await p.setContent('<body style="margin:0;background:#fff"><div id="d" style="display:inline-block;padding:16px"></div></body>');
await p.addScriptTag({ path: 'node_modules/mermaid/dist/mermaid.min.js' });
for (const f of (await readdir(dir)).filter((x) => x.endsWith('.mmd'))) {
  const svg = await p.evaluate(async ([id, codigo]) => {
    window.mermaid.initialize({ startOnLoad: false, theme: 'base', fontFamily: 'Segoe UI, Arial, sans-serif', themeVariables: { primaryColor: '#eaf1f8', primaryBorderColor: '#1f4e79', primaryTextColor: '#1c2530', lineColor: '#5b6875', secondaryColor: '#f4f6f8', tertiaryColor: '#ffffff' }, er: { layoutDirection: 'LR' } });
    const { svg } = await window.mermaid.render(id, codigo);
    document.getElementById('d').innerHTML = svg;
    const s = document.querySelector('#d svg');
    const v = s.viewBox.baseVal;
    s.style.maxWidth = 'none'; s.setAttribute('width', v.width); s.setAttribute('height', v.height);
    return new XMLSerializer().serializeToString(s);
  }, [`d-${f.replace('.mmd', '')}`, await readFile(`${dir}/${f}`, 'utf8')]);
  await writeFile(`${dir}/${f.replace('.mmd', '.svg')}`, svg);
  await p.locator('#d').screenshot({ path: `${dir}/${f.replace('.mmd', '.png')}` });
  console.log(f);
}
await nav.close();
