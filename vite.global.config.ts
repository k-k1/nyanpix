import { defineConfig } from 'vite';
// the single-file build for <script src="…cdn…">
export default defineConfig({
  build: { outDir: 'dist', emptyOutDir: false, lib: { entry: 'src/global.ts', name: 'NyanPix', formats: ['iife'], fileName: () => 'nyanpix.global.js' } },
});
