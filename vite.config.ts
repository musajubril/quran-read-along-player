import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const EVERYAYAH_RECITERS: Record<string, string> = {
  'ar.salahbukhatir': 'Salaah_AbdulRahman_Bukhatir_128kbps',
};

/**
 * Mirrors Vercel's /api/audio-proxy serverless function during local `vite dev`.
 */
function localAudioProxyPlugin(): Plugin {
  return {
    name: 'local-quran-audio-proxy',
    configureServer(server) {
      server.middlewares.use('/api/audio-proxy', async (req, res, next) => {
        if (!req.url) return next();
        const parsed = new URL(req.url, 'http://localhost');
        const reciter = (parsed.searchParams.get('reciter') ?? '').trim();
        const ayahNum = Number(parsed.searchParams.get('ayah'));
        const code = (parsed.searchParams.get('code') ?? '').trim();

        if (
          !/^[a-z0-9._-]{2,40}$/i.test(reciter) ||
          !Number.isInteger(ayahNum) ||
          ayahNum < 1 ||
          ayahNum > 6236
        ) {
          res.statusCode = 400;
          res.end('Invalid reciter or ayah');
          return;
        }

        const everyAyahFolder = EVERYAYAH_RECITERS[reciter];
        if (everyAyahFolder) {
          if (!/^\d{6}$/.test(code)) {
            res.statusCode = 400;
            res.end('Invalid EveryAyah code');
            return;
          }
          try {
            const upstream = await fetch(
              `https://everyayah.com/data/${everyAyahFolder}/${code}.mp3`
            );
            if (upstream.ok) {
              const buf = Buffer.from(await upstream.arrayBuffer());
              res.setHeader('Content-Type', 'audio/mpeg');
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.setHeader('Cache-Control', 'public, max-age=86400');
              res.statusCode = 200;
              res.end(buf);
              return;
            }
          } catch {
            // Fall through to 502
          }
          res.statusCode = 502;
          res.end('Upstream audio fetch failed');
          return;
        }

        for (const br of ['128', '64']) {
          try {
            const upstream = await fetch(
              `https://cdn.islamic.network/quran/audio/${br}/${encodeURIComponent(
                reciter
              )}/${ayahNum}.mp3`
            );
            if (upstream.ok) {
              const buf = Buffer.from(await upstream.arrayBuffer());
              res.setHeader('Content-Type', 'audio/mpeg');
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.setHeader('Cache-Control', 'public, max-age=86400');
              res.statusCode = 200;
              res.end(buf);
              return;
            }
          } catch {
            // Try fallback bitrate
          }
        }

        res.statusCode = 502;
        res.end('Upstream audio fetch failed');
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localAudioProxyPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
