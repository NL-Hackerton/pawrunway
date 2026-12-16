import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Builds dist/widget.js: a dependency-free IIFE that partner pages load with one <script> tag.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'es2018',
    lib: {
      entry: resolve(import.meta.dirname, 'src/widget.ts'),
      name: 'PawRunwayWidget',
      formats: ['iife'],
      fileName: () => 'widget.js',
    },
  },
});
