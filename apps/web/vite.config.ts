import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://localhost:4000' } },
  build: { rollupOptions: { output: { manualChunks: { graficas: ['recharts'], base: ['react', 'react-dom', 'react-router', '@tanstack/react-query'] } } } },
});
