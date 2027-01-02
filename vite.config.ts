import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const EVERYAYAH_RECITERS: Record<string, string> = {
  'ar.husarymuallim': 'Husary_Muallim_128kbps',
  'ar.yasseraldosari': 'Yasser_Ad-Dussary_128kbps',
  'ar.minshawi': 'Minshawy_Murattal_128kbps',
  'ar.minshawimujawwad': 'Minshawy_Mujawwad_192kbps',
  'ar.abdulbasitmujawwad': 'Abdul_Basit_Mujawwad_128kbps',
  'ar.saadalghamdi': 'Ghamadi_40kbps',
  'ar.nasseralqatami': 'Nasser_Alqatami_128kbps',
  'ar.salahbukhatir': 'Salaah_AbdulRahman_Bukhatir_128kbps',
  'ar.alijaber': 'Ali_Jaber_64kbps',
  'ar.faresabbad': 'Fares_Abbad_64kbps',
  'ar.salahalbudair': 'Salah_Al_Budair_128kbps',
  'ar.abdullahaljuhany': 'Abdullaah_3awwaad_Al-Juhaynee_128kbps',
  'ar.abdulmuhsinalqasim': 'Muhsin_Al_Qasim_192kbps',
  'ar.khalidalqahtani': 'Khaalid_Abdullaah_al-Qahtaanee_192kbps',
  'ar.abdullahmatroud': 'Abdullah_Matroud_128kbps',
  'ar.tablawi': 'Mohammad_al_Tablaway_128kbps',
  'ar.mahmoudalialbanna': 'mahmoud_ali_al_banna_32kbps',
  'ar.mustafaismail': 'Mustafa_Ismail_48kbps',
  'ar.ahmedneana': 'Ahmed_Neana_128kbps',
  'ar.khalifaaltunaiji': 'khalefa_al_tunaiji_64kbps',
  'ar.alihajjajsouissi': 'Ali_Hajjaj_AlSuesy_128kbps',
  'ar.sahlyassin': 'Sahl_Yassin_128kbps',
  'ar.muhammadabdulkareem': 'Muhammad_AbdulKareem_128kbps',
  'ar.akramalalaqimy': 'Akram_AlAlaqimy_128kbps',
  'ar.azizalili': 'aziz_alili_128kbps',
  'ar.yasersalamah': 'Yaser_Salamah_128kbps',
  'ar.karimmansoori': 'Karim_Mansoori_40kbps',
  'ar.parhizgar': 'Parhizgar_48kbps',
  'ar.warshabdulbasit': 'warsh/warsh_Abdul_Basit_128kbps',
  'ar.warshibrahimaldosary': 'warsh/warsh_ibrahim_aldosary_128kbps',
  'ar.warshyassinaljazaery': 'warsh/warsh_yassin_al_jazaery_64kbps',
};

const MP3QURAN_RECITERS: Record<string, string> = {
  'ar.okashakameny': 'https://cdn.mp3quran.net/audio/okasha-kameny/r2/',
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
        const surahNum = Number(parsed.searchParams.get('surah'));
        const code = (parsed.searchParams.get('code') ?? '').trim();

        if (!/^[a-z0-9._-]{2,40}$/i.test(reciter)) {
          res.statusCode = 400;
          res.end('Invalid reciter');
          return;
        }

        const mp3QuranBase = MP3QURAN_RECITERS[reciter];
        if (mp3QuranBase) {
          if (!Number.isInteger(surahNum) || surahNum < 1 || surahNum > 114) {
            res.statusCode = 400;
            res.end('Invalid surah');
            return;
          }
          const sss = String(surahNum).padStart(3, '0');
          try {
            const upstream = await fetch(`${mp3QuranBase}${sss}.mp3`);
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

        if (!Number.isInteger(ayahNum) || ayahNum < 1 || ayahNum > 6236) {
          res.statusCode = 400;
          res.end('Invalid ayah');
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
