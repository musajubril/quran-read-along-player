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
  const rawSurah = Array.isArray(req.query?.surah) ? req.query?.surah[0] : req.query?.surah;

  const reciter = (rawReciter ?? '').trim();
  const ayahNum = Number(rawAyah);
  const surahNum = Number(rawSurah);
  const bitrate = rawBitrate && ALLOWED_BITRATES.has(rawBitrate) ? rawBitrate : '128';
  const code = (rawCode ?? '').trim();

  if (!VALID_RECITER.test(reciter)) {
    res.status(400).json({ error: 'Invalid reciter parameter.' });
    return;
  }

  const mp3QuranBase = MP3QURAN_RECITERS[reciter];
  if (mp3QuranBase) {
    if (!Number.isInteger(surahNum) || surahNum < 1 || surahNum > 114) {
      res.status(400).json({ error: 'Invalid MP3Quran surah parameter.' });
      return;
    }
    const sss = String(surahNum).padStart(3, '0');
    const upstreamUrl = `${mp3QuranBase}${sss}.mp3`;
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

  if (!Number.isInteger(ayahNum) || ayahNum < 1 || ayahNum > 6236) {
    res.status(400).json({ error: 'Invalid ayah parameter.' });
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
