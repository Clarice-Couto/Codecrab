import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  plugins: [preact()],
  resolve: {
    alias: { '@shared': fileURLToPath(new URL('./functions/src/shared', import.meta.url)) },
  },
  server: { host: true, port: 5173 },
  build: { target: 'es2020', sourcemap: true },
});
