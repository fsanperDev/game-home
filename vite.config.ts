import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * GitHub Pages no conoce las rutas de la SPA: al recargar /partida/... sirve 404.html.
 * Copiamos index.html como 404.html para que la app arranque igualmente.
 */
const spaFallback = (): Plugin => ({
  name: 'spa-404-fallback',
  apply: 'build',
  closeBundle() {
    const dist = path.resolve(__dirname, 'dist');
    if (fs.existsSync(path.join(dist, 'index.html'))) {
      fs.copyFileSync(path.join(dist, 'index.html'), path.join(dist, '404.html'));
    }
  },
});

/**
 * PWA: escribe en dist/sw.js la lista de TODOS los ficheros de la web y una versión única por compilación,
 * para que la app funcione entera sin conexión y cada publicación se detecte como actualización.
 */
const pwaPrecache = (): Plugin => ({
  name: 'pwa-precache',
  apply: 'build',
  closeBundle() {
    const dist = path.resolve(__dirname, 'dist');
    const swPath = path.join(dist, 'sw.js');
    if (!fs.existsSync(swPath)) return;
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) walk(full);
        else files.push(path.relative(dist, full).split(path.sep).join('/'));
      }
    };
    walk(dist);
    const list = files
      .filter((f) => f !== 'sw.js' && f !== '404.html' && !f.endsWith('.map'))
      .sort()
      .map((f) => `./${f}`);
    const urls = ['./', ...list];
    const hash = crypto.createHash('sha256');
    for (const f of list) hash.update(f).update(fs.readFileSync(path.join(dist, f.slice(2))));
    const build = `${process.env.npm_package_version ?? '0'}-${hash.digest('hex').slice(0, 10)}`;
    let sw = fs.readFileSync(swPath, 'utf8');
    sw = sw.replace(/^const BUILD_ID = .*;$/m, `const BUILD_ID = ${JSON.stringify(build)};`);
    sw = sw.replace(/^const PRECACHE_URLS = .*;$/m, `const PRECACHE_URLS = ${JSON.stringify(urls)};`);
    fs.writeFileSync(swPath, sw);
  },
});

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react(), tailwindcss(), spaFallback(), pwaPrecache()],
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom', '@tanstack/react-query'],
          charts: ['recharts'],
          motion: ['motion'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  preview: {
    port: 4173,
  },
});
