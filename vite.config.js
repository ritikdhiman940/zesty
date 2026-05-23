import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

function readEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function resolveGoogleMapsKey(mode) {
  const rootEnv = loadEnv(mode, process.cwd(), '');
  const serverEnv = readEnvFile(path.join(process.cwd(), 'server', '.env'));
  return (
    rootEnv.VITE_GOOGLE_MAPS_API_KEY ||
    rootEnv.GOOGLE_MAPS_API_KEY ||
    serverEnv.VITE_GOOGLE_MAPS_API_KEY ||
    serverEnv.GOOGLE_MAPS_API_KEY ||
    ''
  );
}

export default defineConfig(({ mode }) => {
  const googleMapsKey = resolveGoogleMapsKey(mode);

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [],
        manifest: {
          name: 'Zesty Food Delivery',
          short_name: 'Zesty',
          description: 'Order food like Zomato / Swiggy',
          theme_color: '#0a0e1a',
          background_color: '#0a0e1a',
          display: 'standalone',
          start_url: '/',
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/.*\.(?:png|jpg|jpeg|svg|webp)$/,
              handler: 'CacheFirst',
              options: { cacheName: 'images', expiration: { maxEntries: 60 } },
            },
          ],
        },
      }),
    ],
    define: googleMapsKey
      ? { 'import.meta.env.VITE_GOOGLE_MAPS_API_KEY': JSON.stringify(googleMapsKey) }
      : undefined,
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:3001',
          changeOrigin: true,
          secure: false,
          configure(proxy) {
            proxy.on('error', (_err, _req, res) => {
              if (res && !res.headersSent && typeof res.writeHead === 'function') {
                res.writeHead(503, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    error:
                      'API server is not running. In a second terminal run: cd server && npm run dev',
                  }),
                );
              }
            });
          },
        },
        '/socket.io': {
          target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:3001',
          ws: true,
          secure: false,
        },
      },
    },
  };
});
