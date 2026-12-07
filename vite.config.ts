import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import net from 'net';
import path from 'path';
import {defineConfig} from 'vite';

function probeHost(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({host, port});
    const done = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(300);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

function isLocalPortOpen(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    let pending = 2;
    let settled = false;
    const finish = (open: boolean) => {
      if (settled) return;
      if (open) {
        settled = true;
        resolve(true);
      } else {
        pending -= 1;
        if (pending === 0) {
          settled = true;
          resolve(false);
        }
      }
    };
    probeHost('127.0.0.1', port).then(finish);
    probeHost('::1', port).then(finish);
  });
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Auto-connect standalone React DevTools during dev when running on port 8097.
      {
        name: 'react-devtools-standalone',
        apply: 'serve',
        async transformIndexHtml(html) {
          if (await isLocalPortOpen(8097)) {
            return {
              html,
              tags: [
                {
                  tag: 'script',
                  attrs: {src: 'http://localhost:8097'},
                  injectTo: 'head-prepend',
                },
              ],
            };
          }
          return html;
        },
      },
      // Silence Vite dev client's verbose console.debug logs ("[vite] connecting..." / "connected.").
      {
        name: 'silence-vite-client-debug',
        apply: 'serve',
        transform(code, id) {
          if (id.replace(/\\/g, '/').endsWith('vite/dist/client/client.mjs')) {
            return {
              code: code.replace(/\bconsole\.debug\(/g, '(function(){})('),
              map: null,
            };
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
