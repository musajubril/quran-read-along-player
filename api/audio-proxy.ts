/**
 * Vercel Serverless Function: CORS-enabled audio proxy for Islamic Network Quran CDN
 * and allowlisted EveryAyah reciters.
 *
 * Strictly allowlists:
 * - https://cdn.islamic.network/quran/audio/{bitrate}/{reciter}/{ayah}.mp3
 * - https://everyayah.com/data/{allowlistedSubfolder}/{SSSAAA}.mp3
 * so the client-side Reel Studio can decode ayah MP3s via Web Audio API without CORS blocks.
 */

const VALID_RECITER = /^[a-z0-9._-]{2,40}$/i;
const VALID_EVERYAYAH_CODE = /^\d{6}$/;
const ALLOWED_BITRATES = new Set(['128', '64']);

const EVERYAYAH_RECITERS: Record<string, string> = {
  'ar.salahbukhatir': 'Salaah_AbdulRahman_Bukhatir_128kbps',
};

export default async function handler(
  req: { query?: Record<string, string | string[] | undefined>; method?: string },
  res: {
    setHeader: (name: string, value: string) => void;
    status: (code: number) => {
      send: (body: unknown) => void;
      end: () => void;
      json: (body: unknown) => void;
    };
  }
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const rawReciter = Array.isArray(req.query?.reciter)
    ? req.query?.reciter[0]
    : req.query?.reciter;
  const rawAyah = Array.isArray(req.query?.ayah) ? req.query?.ayah[0] : req.query?.ayah;
  const rawBitrate = Array.isArray(req.query?.bitrate)
    ? req.query?.bitrate[0]
    : req.query?.bitrate;
  const rawCode = Array.isArray(req.query?.code) ? req.query?.code[0] : req.query?.code;

  const reciter = (rawReciter ?? '').trim();
  const ayahNum = Number(rawAyah);
  const bitrate = rawBitrate && ALLOWED_BITRATES.has(rawBitrate) ? rawBitrate : '128';
  const code = (rawCode ?? '').trim();

  if (
    !VALID_RECITER.test(reciter) ||
    !Number.isInteger(ayahNum) ||
    ayahNum < 1 ||
    ayahNum > 6236
  ) {
    res.status(400).json({ error: 'Invalid reciter or ayah parameter.' });
    return;
  }

  const everyAyahFolder = EVERYAYAH_RECITERS[reciter];
  if (everyAyahFolder) {
    if (!VALID_EVERYAYAH_CODE.test(code)) {
      res.status(400).json({ error: 'Invalid EveryAyah surah/ayah code.' });
      return;
    }
    const upstreamUrl = `https://everyayah.com/data/${everyAyahFolder}/${code}.mp3`;
    try {
      const upstream = await fetch(upstreamUrl);
      if (upstream.ok) {
        const buffer = Buffer.from(await upstream.arrayBuffer());
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.status(200).send(buffer);
        return;
      }
    } catch {
      // Fall through to 502 below
    }
    res.status(502).json({ error: 'Unable to fetch upstream recitation audio.' });
    return;
  }

  const bitratesToTry = bitrate === '128' ? ['128', '64'] : ['64'];

  for (const br of bitratesToTry) {
    const upstreamUrl = `https://cdn.islamic.network/quran/audio/${br}/${encodeURIComponent(
      reciter
    )}/${ayahNum}.mp3`;

    try {
      const upstream = await fetch(upstreamUrl);
      if (upstream.ok) {
        const buffer = Buffer.from(await upstream.arrayBuffer());
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.status(200).send(buffer);
        return;
      }
    } catch {
      // Try next bitrate fallback
    }
  }

  res.status(502).json({ error: 'Unable to fetch upstream recitation audio.' });
}
