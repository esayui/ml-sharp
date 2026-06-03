import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
  worker: {
    format: 'es',
  },
  server: {
    open: true,
  },
});
