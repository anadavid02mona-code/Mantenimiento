import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import autoprefixer from 'autoprefixer';
import tailwindcss from 'tailwindcss';
import { defineConfig, type Plugin } from 'vite';
import tema from '../web/tailwind.config.js';

const web = resolve(__dirname, '../web/src');
/** Las pantallas compartidas importan `lib/api`; aquí se les entrega la versión del escritorio. */
const apiDeEscritorio: Plugin = {
  name: 'api-de-escritorio', enforce: 'pre',
  resolveId: (id, desde) => (/(^|\/)(lib\/)?api$/.test(id) && desde?.replaceAll('\\', '/').includes('/apps/web/src/') ? resolve(__dirname, 'src/ventana/api.ts') : null),
};
export default defineConfig({
  root: resolve(__dirname, 'src/ventana'), publicDir: resolve(__dirname, 'publico'), plugins: [apiDeEscritorio, react()], resolve: { alias: { '@web': web } },
  css: { postcss: { plugins: [tailwindcss({ ...tema, content: [`${web.replaceAll('\\', '/')}/**/*.tsx`, `${resolve(__dirname, 'src/ventana').replaceAll('\\', '/')}/**/*.tsx`] }), autoprefixer()] } },
  build: { outDir: resolve(__dirname, 'dist/ventana'), emptyOutDir: true, target: 'chrome140' },
});
