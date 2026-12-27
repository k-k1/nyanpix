import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
export default defineConfig({ base: './', define: { NYANPIX_VERSION: JSON.stringify(version) }, build: { outDir: 'dist', assetsInlineLimit: 0, modulePreload: false } });
