import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { resolve } from 'node:path';

// `npm run build` produces a normal multi-file build in dist/ (Zealandia and the Mangō shark page).
// `npm run build:single` inlines everything into one self-contained dist-single/index.html.
// `npm run build:shark` (mode shark-single) inlines the shark page into dist-single/shark.html, beside it.
export default defineConfig(({ mode }) => {
  const single = mode === 'single' || mode === 'shark-single';
  return {
    base: './',
    plugins: single ? [viteSingleFile()] : [],
    build: {
      outDir: single ? 'dist-single' : 'dist',
      emptyOutDir: mode !== 'shark-single',
      target: 'es2022',
      assetsInlineLimit: single ? 100_000_000 : 4096,
      rollupOptions: mode === 'shark-single'
        ? { input: resolve(__dirname, 'shark.html') }
        : mode === 'single' ? {} : { input: { main: resolve(__dirname, 'index.html'), shark: resolve(__dirname, 'shark.html') } },
    },
    server: { host: true },
  };
});
