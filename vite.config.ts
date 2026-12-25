import { defineConfig } from 'vite';
import { assetManifest } from './vite/assetManifest.ts';

export default defineConfig({
  base: './',
  plugins: [assetManifest()],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { host: true },
});
