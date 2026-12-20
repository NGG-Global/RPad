import { defineConfig, type Plugin, type Connect } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

// COOP/COEP make the page cross-origin isolated so that WebR and Pyodide can use
// a SharedArrayBuffer (which is what makes interrupting R and Python code work).
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

/**
 * WebR's lazy virtual filesystem ships as `*.data.gz` files that WebR inflates
 * itself. Static servers must deliver them as opaque gzip files, NOT with
 * `Content-Encoding: gzip` (the browser would inflate them first and WebR's
 * inflate then fails). Vite's static server (sirv) adds that header for `.gz`
 * files, so strip it for the self-hosted WebR tree in dev and preview.
 */
function webrGzipPassthrough(): Plugin {
  const patch = (server: { middlewares: Connect.Server }) => {
    server.middlewares.use((req, res, next) => {
      if (req.url?.includes('/webr/') && req.url.includes('.gz')) {
        const setHeader = res.setHeader.bind(res);
        res.setHeader = (name: string, value: number | string | readonly string[]) => {
          if (name.toLowerCase() === 'content-encoding') return res;
          return setHeader(name, value);
        };
        res.setHeader('Content-Type', 'application/gzip');
      }
      next();
    });
  };
  return { name: 'rpad-webr-gzip-passthrough', configureServer: patch, configurePreviewServer: patch };
}

/**
 * Base path of the deployed site. GitHub Pages project sites live under
 * `/<repository>/`, so the deploy workflow sets BASE_PATH=/RPad/.
 */
const base = (process.env.BASE_PATH ?? '/').replace(/\/?$/, '/');

export default defineConfig({
  base,
  plugins: [
    webrGzipPassthrough(),
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      // The WebR (~47 MB) and Pyodide (~12 MB) distributions are large. They are
      // not precached; the custom service worker (src/sw.ts) caches them at
      // runtime on first use.
      includeAssets: ['icons/*.svg', 'icons/*.png'],
      manifest: {
        name: 'RPad — R & Python Workspace',
        short_name: 'RPad',
        description: 'Tablet-first R and Python programming workspace powered by WebR and Pyodide',
        lang: 'he',
        dir: 'rtl',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'any',
        background_color: '#f7f7f8',
        theme_color: '#1f4e79',
        icons: [
          { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
          { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
          { src: `${base}icons/icon-512-maskable.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['webr/**', 'pyodide/**'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  server: { headers: isolationHeaders, port: 5173 },
  preview: { headers: isolationHeaders, port: 4173 },
  optimizeDeps: { exclude: ['webr', 'pyodide'] },
  // The Python worker is a module worker: it imports the self-hosted pyodide.mjs at runtime.
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: {
          codemirror: ['codemirror', '@codemirror/state', '@codemirror/view', '@codemirror/language', '@codemirror/commands', '@codemirror/search', '@codemirror/autocomplete', '@codemirror/legacy-modes/mode/r', '@codemirror/legacy-modes/mode/python'],
        },
      },
    },
  },
});
