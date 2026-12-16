import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

// Same measurement as the notebook: gzip level 9 of the exported model file.
const MODEL_GZIP_BYTES = gzipSync(readFileSync(resolve(import.meta.dirname, 'public/model/stay_model.json')), { level: 9 }).length;

interface VercelHeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

/**
 * `vite preview` ignores vercel.json, so apply its page-level headers (CSP, X-Frame-Options) here too.
 * E2E then runs under the same policy as production. Sources in vercel.json are plain regex paths.
 */
function vercelPageHeaders(): Plugin {
  const config = JSON.parse(readFileSync(resolve(import.meta.dirname, 'vercel.json'), 'utf8')) as { headers: VercelHeaderRule[] };
  const rules = config.headers
    .filter((r) => r.headers.some((h) => h.key === 'Content-Security-Policy'))
    .map((r) => ({ re: new RegExp(`^${r.source}$`), headers: r.headers }));
  return {
    name: 'vercel-page-headers',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '/').split('?')[0];
        for (const r of rules) if (r.re.test(path)) for (const h of r.headers) res.setHeader(h.key, h.value);
        next();
      });
    },
  };
}

// Two HTML entries: the app and the partner test page for the widget.
// The widget script itself is built separately as an IIFE (vite.widget.config.mts).
export default defineConfig({
  plugins: [preact(), vercelPageHeaders()],
  define: { __MODEL_GZIP_BYTES__: JSON.stringify(MODEL_GZIP_BYTES) },
  build: {
    outDir: 'dist',
    target: 'es2020',
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        widgetDemo: resolve(import.meta.dirname, 'widget-demo.html'),
      },
    },
  },
  preview: { port: 4173, strictPort: true },
});
