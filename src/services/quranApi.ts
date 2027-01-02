import type { QuranAyah, QuranReciter, SurahDetail, SurahSummary } from '../types/quran';

const API_BASE = 'https://api.alquran.cloud/v1';
const SURAH_LIST_CACHE_KEY = 'quran_api_surah_list_v1';
const SURAH_TEXT_CACHE_PREFIX = 'quran_api_surah_text_v2_';
const MP3QURAN_TIMING_CACHE_PREFIX = 'mp3quran_timing_v1_';

interface Mp3QuranAyahTiming {
  ayah: number;
  start_time: number; // milliseconds
  end_time: number; // milliseconds
}

const mp3QuranTimingMemCache = new Map<string, Mp3QuranAyahTiming[]>();

/**
 * Curated, verified verse-by-verse Arabic reciters available on AlQuran.cloud (Islamic Network CDN),
 * EveryAyah, and MP3Quran timestamp-synced Surahs (48 total verified full-Quran reciters & styles).
 */
export const FEATURED_RECITERS: QuranReciter[] = [
  {
    identifier: 'ar.alafasy',
    englishName: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري راشد العفاسي',
    style: 'Murattal',
  },
  {
    identifier: 'ar.husary',
    englishName: 'Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    style: 'Murattal (Clear for Study)',
  },
  {
    identifier: 'ar.husarymuallim',
    englishName: 'Al-Husary (Muallim)',
    arabicName: 'محمود خليل الحصري (المعلم)',
    style: 'Teaching (Muallim)',
    everyAyahSubfolder: 'Husary_Muallim_128kbps',
  },
  {
    identifier: 'ar.husarymujawwad',
    englishName: 'Al-Husary (Mujawwad)',
    arabicName: 'محمود خليل الحصري (المجود)',
    style: 'Mujawwad',
  },
  {
    identifier: 'ar.abdurrahmaansudais',
    englishName: 'Abdurrahmaan As-Sudais',
    arabicName: 'عبدالرحمن السديس',
    style: 'Murattal',
  },
  {
    identifier: 'ar.mahermuaiqly',
    englishName: 'Maher Al Muaiqly',
    arabicName: 'ماهر المعيقلي',
    style: 'Murattal',
  },
  {
    identifier: 'ar.yasseraldosari',
    englishName: 'Yasser Al-Dosari',
    arabicName: 'ياسر الدوسري',
    style: 'Murattal',
    everyAyahSubfolder: 'Yasser_Ad-Dussary_128kbps',
  },
  {
    identifier: 'ar.minshawi',
    englishName: 'Muhammad Siddiq Al-Minshawi',
    arabicName: 'محمد صديق المنشاوي',
    style: 'Murattal',
    everyAyahSubfolder: 'Minshawy_Murattal_128kbps',
  },
  {
    identifier: 'ar.minshawimujawwad',
    englishName: 'Al-Minshawi (Mujawwad)',
    arabicName: 'محمد صديق المنشاوي (المجود)',
    style: 'Mujawwad',
    everyAyahSubfolder: 'Minshawy_Mujawwad_192kbps',
  },
  {
    identifier: 'ar.abdulsamad',
    englishName: 'Abdul Basit Abdus Samad',
    arabicName: 'عبدالباسط عبدالصمد',
    style: 'Murattal',
  },
  {
    identifier: 'ar.abdulbasitmujawwad',
    englishName: 'Abdul Basit (Mujawwad)',
    arabicName: 'عبدالباسط عبدالصمد (المجود)',
    style: 'Mujawwad',
    everyAyahSubfolder: 'Abdul_Basit_Mujawwad_128kbps',
  },
  {
    identifier: 'ar.saadalghamdi',
    englishName: 'Saad Al-Ghamdi',
    arabicName: 'سعد الغامدي',
    style: 'Murattal',
    everyAyahSubfolder: 'Ghamadi_40kbps',
  },
  {
    identifier: 'ar.nasseralqatami',
    englishName: 'Nasser Al-Qatami',
    arabicName: 'ناصر القطامي',
    style: 'Murattal',
    everyAyahSubfolder: 'Nasser_Alqatami_128kbps',
  },
  {
    identifier: 'ar.shaatree',
    englishName: 'Abu Bakr Ash-Shaatree',
    arabicName: 'أبو بكر الشاطري',
    style: 'Murattal',
  },
  {
    identifier: 'ar.saoodshuraym',
    englishName: 'Saood Ash-Shuraym',
    arabicName: 'سعود الشريم',
    style: 'Murattal',
  },
  {
    identifier: 'ar.hudhaify',
    englishName: 'Ali Al-Hudhaify',
    arabicName: 'علي بن عبدالرحمن الحذيفي',
    style: 'Murattal',
  },
  {
    identifier: 'ar.salahbukhatir',
    englishName: 'Salah Bukhatir',
    arabicName: 'صلاح بو خاطر',
    style: 'Murattal',
    everyAyahSubfolder: 'Salaah_AbdulRahman_Bukhatir_128kbps',
  },
  {
    identifier: 'ar.okashakameny',
    englishName: 'Okasha Kameny (Al-Bazzi)',
    arabicName: 'عكاشة كميني (البزي عن ابن كثير)',
    style: 'Al-Bazzi · Ibn Kathir',
    mp3QuranConfig: {
      readId: 296,
      serverBase: 'https://cdn.mp3quran.net/audio/okasha-kameny/r2/',
    },
  },
  {
    identifier: 'ar.alijaber',
    englishName: 'Ali Jaber',
    arabicName: 'علي جابر',
    style: 'Murattal',
    everyAyahSubfolder: 'Ali_Jaber_64kbps',
  },
  {
    identifier: 'ar.faresabbad',
    englishName: 'Fares Abbad',
    arabicName: 'فارس عباد',
    style: 'Murattal',
    everyAyahSubfolder: 'Fares_Abbad_64kbps',
  },
  {
    identifier: 'ar.salahalbudair',
    englishName: 'Salah Al-Budair',
    arabicName: 'صلاح البدير',
    style: 'Murattal',
    everyAyahSubfolder: 'Salah_Al_Budair_128kbps',
  },
  {
    identifier: 'ar.abdullahaljuhany',
    englishName: 'Abdullah Awad Al-Juhany',
    arabicName: 'عبدالله عواد الجهني',
    style: 'Murattal',
    everyAyahSubfolder: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps',
  },
  {
    identifier: 'ar.abdulmuhsinalqasim',
    englishName: 'Abdul Muhsin Al-Qasim',
    arabicName: 'عبدالمحسن القاسم',
    style: 'Murattal',
    everyAyahSubfolder: 'Muhsin_Al_Qasim_192kbps',
  },
  {
    identifier: 'ar.khalidalqahtani',
    englishName: 'Khalid Abdullah Al-Qahtani',
    arabicName: 'خالد عبدالله القحطاني',
    style: 'Murattal',
    everyAyahSubfolder: 'Khaalid_Abdullaah_al-Qahtaanee_192kbps',
  },
  {
    identifier: 'ar.muhammadayyoub',
    englishName: 'Muhammad Ayyoub',
    arabicName: 'محمد أيوب',
    style: 'Murattal',
  },
  {
    identifier: 'ar.muhammadjibreel',
    englishName: 'Muhammad Jibreel',
    arabicName: 'محمد جبريل',
    style: 'Murattal',
  },
  {
    identifier: 'ar.abdullahbasfar',
    englishName: 'Abdullah Basfar',
    arabicName: 'عبد الله بصفر',
    style: 'Murattal',
  },
  {
    identifier: 'ar.abdullahmatroud',
    englishName: 'Abdullah Matroud',
    arabicName: 'عبدالله مطرود',
    style: 'Murattal',
    everyAyahSubfolder: 'Abdullah_Matroud_128kbps',
  },
  {
    identifier: 'ar.ahmedajamy',
    englishName: 'Ahmed ibn Ali Al-Ajamy',
    arabicName: 'أحمد بن علي العجمي',
    style: 'Murattal',
  },
  {
    identifier: 'ar.hanirifai',
    englishName: 'Hani Ar-Rifai',
    arabicName: 'هاني الرفاعي',
    style: 'Murattal',
  },
  {
    identifier: 'ar.ibrahimakhbar',
    englishName: 'Ibrahim Al-Akhdar',
    arabicName: 'إبراهيم الأخضر',
    style: 'Murattal',
  },
  {
    identifier: 'ar.aymanswoaid',
    englishName: 'Ayman Sowaid',
    arabicName: 'أيمن سويد',
    style: 'Tajweed Study',
  },
  {
    identifier: 'ar.tablawi',
    englishName: 'Mohammad Al-Tablawi',
    arabicName: 'محمد محمود الطبلاوي',
    style: 'Murattal',
    everyAyahSubfolder: 'Mohammad_al_Tablaway_128kbps',
  },
  {
    identifier: 'ar.mahmoudalialbanna',
    englishName: 'Mahmoud Ali Al-Banna',
    arabicName: 'محمود علي البنا',
    style: 'Murattal',
    everyAyahSubfolder: 'mahmoud_ali_al_banna_32kbps',
  },
  {
    identifier: 'ar.mustafaismail',
    englishName: 'Mustafa Ismail',
    arabicName: 'مصطفى إسماعيل',
    style: 'Murattal',
    everyAyahSubfolder: 'Mustafa_Ismail_48kbps',
  },
  {
    identifier: 'ar.ahmedneana',
    englishName: 'Ahmed Neana',
    arabicName: 'أحمد نعينع',
    style: 'Murattal',
    everyAyahSubfolder: 'Ahmed_Neana_128kbps',
  },
  {
    identifier: 'ar.khalifaaltunaiji',
    englishName: 'Khalifa Al-Tunaiji',
    arabicName: 'خليفة الطنيجي',
    style: 'Murattal',
    everyAyahSubfolder: 'khalefa_al_tunaiji_64kbps',
  },
  {
    identifier: 'ar.alihajjajsouissi',
    englishName: 'Ali Hajjaj Al-Souissi',
    arabicName: 'علي حجاج السويسي',
    style: 'Murattal',
    everyAyahSubfolder: 'Ali_Hajjaj_AlSuesy_128kbps',
  },
  {
    identifier: 'ar.sahlyassin',
    englishName: 'Sahl Yassin',
    arabicName: 'سهل ياسين',
    style: 'Murattal',
    everyAyahSubfolder: 'Sahl_Yassin_128kbps',
  },
  {
    identifier: 'ar.muhammadabdulkareem',
    englishName: 'Muhammad AbdulKareem',
    arabicName: 'محمد عبدالكريم',
    style: 'Murattal',
    everyAyahSubfolder: 'Muhammad_AbdulKareem_128kbps',
  },
  {
    identifier: 'ar.akramalalaqimy',
    englishName: 'Akram Al-Alaqimy',
    arabicName: 'أكرم العلاقمي',
    style: 'Murattal',
    everyAyahSubfolder: 'Akram_AlAlaqimy_128kbps',
  },
  {
    identifier: 'ar.azizalili',
    englishName: 'Aziz Alili',
    arabicName: 'عزيز عليلي',
    style: 'Murattal',
    everyAyahSubfolder: 'aziz_alili_128kbps',
  },
  {
    identifier: 'ar.yasersalamah',
    englishName: 'Yaser Salamah',
    arabicName: 'ياسر سلامة',
    style: 'Murattal',
    everyAyahSubfolder: 'Yaser_Salamah_128kbps',
  },
  {
    identifier: 'ar.karimmansoori',
    englishName: 'Karim Mansoori',
    arabicName: 'كريم منصوري',
    style: 'Murattal',
    everyAyahSubfolder: 'Karim_Mansoori_40kbps',
  },
  {
    identifier: 'ar.parhizgar',
    englishName: 'Shahriyar Parhizgar',
    arabicName: 'شهريار برهيزكار',
    style: 'Murattal',
    everyAyahSubfolder: 'Parhizgar_48kbps',
  },
  {
    identifier: 'ar.warshabdulbasit',
    englishName: 'Abdul Basit (Warsh)',
    arabicName: 'عبدالباسط عبدالصمد (ورش)',
    style: 'Warsh',
    everyAyahSubfolder: 'warsh/warsh_Abdul_Basit_128kbps',
  },
  {
    identifier: 'ar.warshibrahimaldosary',
    englishName: 'Ibrahim Al-Dosary (Warsh)',
    arabicName: 'إبراهيم الدوسري (ورش)',
    style: 'Warsh',
    everyAyahSubfolder: 'warsh/warsh_ibrahim_aldosary_128kbps',
  },
  {
    identifier: 'ar.warshyassinaljazaery',
    englishName: 'Yassin Al-Jazaery (Warsh)',
    arabicName: 'ياسين الجزائري (ورش)',
    style: 'Warsh',
    everyAyahSubfolder: 'warsh/warsh_yassin_al_jazaery_64kbps',
  },
];

export const DEFAULT_RECITER_ID = 'ar.alafasy';

const BISMILLAH_UTHMANI = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

function cleanArabicText(raw: string, surahNumber: number, ayahNumberInSurah: number): string {
  // Strip UTF-8 BOM that AlQuran.cloud includes on Surah 1 Ayah 1
  let text = raw.replace(/^\uFEFF/, '').trim();

  // For all Surahs except Al-Fatihah (1) and At-Tawbah (9), quran-uthmani prepends
  // the Bismillah to Ayah 1; strip it so we render a dedicated centered Bismillah header.
  if (surahNumber !== 1 && surahNumber !== 9 && ayahNumberInSurah === 1) {
    if (text.startsWith(BISMILLAH_UTHMANI)) {
      text = text.slice(BISMILLAH_UTHMANI.length).trim();
    }
  }
  return text;
}

/**
 * Converts Western digits into traditional Arabic-Indic verse numerals (e.g. 12 -> ١٢).
 */
export function toArabicIndicDigits(num: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num)
    .split('')
    .map((ch) => {
      const code = ch.charCodeAt(0) - 48;
      return code >= 0 && code <= 9 ? digits[code] : ch;
    })
    .join('');
}

export function getReciterById(reciterId: string): QuranReciter {
  return (
    FEATURED_RECITERS.find((r) => r.identifier === reciterId) ?? FEATURED_RECITERS[0]
  );
}

/**
 * Fetches the full list of 114 Surahs (cached in localStorage for instant offline reload).
 */
export async function fetchSurahList(): Promise<SurahSummary[]> {
  try {
    const cachedRaw = localStorage.getItem(SURAH_LIST_CACHE_KEY);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as SurahSummary[];
      if (Array.isArray(cached) && cached.length === 114) {
        return cached;
      }
    }
  } catch {
    // Proceed to network fetch
  }

  const response = await fetch(`${API_BASE}/surah`);
  if (!response.ok) {
    throw new Error(`Unable to load Surah list (HTTP ${response.status}).`);
  }
  const json = (await response.json()) as {
    code: number;
    data: Array<{
      number: number;
      name: string;
      englishName: string;
      englishNameTranslation: string;
      numberOfAyahs: number;
      revelationType: string;
    }>;
  };

  const list: SurahSummary[] = json.data.map((s) => ({
    number: s.number,
    name: s.name,
    englishName: s.englishName,
    englishNameTranslation: s.englishNameTranslation,
    numberOfAyahs: s.numberOfAyahs,
    revelationType: s.revelationType,
  }));

  try {
    localStorage.setItem(SURAH_LIST_CACHE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }

  return list;
}

interface CachedSurahBase {
  surah: SurahSummary;
  ayahs: Array<{
    number: number;
    numberInSurah: number;
    arabicText: string;
    transliterationText: string;
    translationText: string;
    juz: number;
    page: number;
  }>;
}

interface AlQuranEditionAyah {
  number: number;
  numberInSurah: number;
  text: string;
  audio?: string;
  audioSecondary?: string[];
  juz: number;
  page: number;
}

interface AlQuranEditionBlock {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  numberOfAyahs: number;
  ayahs: AlQuranEditionAyah[];
  edition: {
    identifier: string;
  };
}

async function fetchMp3QuranTimings(
  readId: number,
  surahNumber: number
): Promise<Mp3QuranAyahTiming[]> {
  const cacheKey = `${readId}_${surahNumber}`;
  const mem = mp3QuranTimingMemCache.get(cacheKey);
  if (mem) return mem;

  try {
    const cachedRaw = localStorage.getItem(`${MP3QURAN_TIMING_CACHE_PREFIX}${cacheKey}`);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as Mp3QuranAyahTiming[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        mp3QuranTimingMemCache.set(cacheKey, parsed);
        return parsed;
      }
    }
  } catch {
    // Proceed to fetch
  }

  const res = await fetch(
    `https://mp3quran.net/api/v3/ayat_timing?surah=${surahNumber}&read=${readId}`
  );
  if (!res.ok) {
    throw new Error(`Could not load ayah timings for Surah ${surahNumber} (HTTP ${res.status}).`);
  }
  const json = (await res.json()) as Mp3QuranAyahTiming[] | { value?: Mp3QuranAyahTiming[] };
  const list = Array.isArray(json) ? json : Array.isArray(json?.value) ? json.value : [];
  const cleaned = list
    .filter(
      (item) =>
        item &&
        typeof item.ayah === 'number' &&
        item.ayah >= 1 &&
        typeof item.start_time === 'number' &&
        typeof item.end_time === 'number'
    )
    .sort((a, b) => a.ayah - b.ayah);

  mp3QuranTimingMemCache.set(cacheKey, cleaned);
  try {
    localStorage.setItem(`${MP3QURAN_TIMING_CACHE_PREFIX}${cacheKey}`, JSON.stringify(cleaned));
  } catch {
    // Ignore storage quota
  }
  return cleaned;
}

function attachMp3QuranAudio(
  ayahs: Array<{
    number: number;
    numberInSurah: number;
    arabicText: string;
    transliterationText: string;
    translationText: string;
    juz: number;
    page: number;
  }>,
  surahNumber: number,
  serverBase: string,
  timings: Mp3QuranAyahTiming[]
): QuranAyah[] {
  const sss = String(surahNumber).padStart(3, '0');
  const surahAudioUrl = `${serverBase}${sss}.mp3`;
  const byAyah = new Map<number, Mp3QuranAyahTiming>();
  for (const t of timings) {
    byAyah.set(t.ayah, t);
  }
  const lastTiming = timings.length > 0 ? timings[timings.length - 1] : null;
  const maxSurahAyah = ayahs.length;

  return ayahs.map((a, idx) => {
    const exact = byAyah.get(a.numberInSurah) ?? timings[Math.min(idx, timings.length - 1)];
    const startSec = exact ? Math.max(0, exact.start_time / 1000) : 0;
    let endSec = exact ? Math.max(startSec + 0.5, exact.end_time / 1000) : undefined;

    // If this Riwayah has extra verse divisions at the end (e.g. Al-Ikhlas 5 vs 4),
    // extend the last displayed ayah cleanly to the end of the Surah audio.
    if (a.numberInSurah === maxSurahAyah && lastTiming && endSec !== undefined) {
      endSec = Math.max(endSec, lastTiming.end_time / 1000);
    }

    return {
      ...a,
      audioUrl: surahAudioUrl,
      audioFallbacks: [],
      audioStartSec: startSec,
      audioEndSec: endSec,
    };
  });
}

function buildAudioUrls(
  reciterId: string,
  globalAyahNumber: number,
  surahNumber: number,
  ayahNumberInSurah: number
): {
  primary: string;
  fallbacks: string[];
} {
  const reciter = FEATURED_RECITERS.find((r) => r.identifier === reciterId);
  if (reciter?.everyAyahSubfolder) {
    const sss = String(surahNumber).padStart(3, '0');
    const aaa = String(ayahNumberInSurah).padStart(3, '0');
    return {
      primary: `https://everyayah.com/data/${reciter.everyAyahSubfolder}/${sss}${aaa}.mp3`,
      fallbacks: [],
    };
  }

  return {
    primary: `https://cdn.islamic.network/quran/audio/128/${reciterId}/${globalAyahNumber}.mp3`,
    fallbacks: [
      `https://cdn.islamic.network/quran/audio/64/${reciterId}/${globalAyahNumber}.mp3`,
    ],
  };
}

/**
 * Fetches a complete Surah with Uthmani Arabic text, Sahih International English translation,
 * and ayah-by-ayah audio URLs for the selected reciter.
 * Text + metadata are cached in localStorage so switching reciters or re-opening is instant.
 */
export async function fetchSurahDetail(
  surahNumber: number,
  reciterId: string
): Promise<SurahDetail> {
  const reciter = getReciterById(reciterId);
  const mp3Quran = reciter.mp3QuranConfig;

  // Check if Arabic + English text is already cached locally
  try {
    const cachedRaw = localStorage.getItem(`${SURAH_TEXT_CACHE_PREFIX}${surahNumber}`);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as CachedSurahBase;
      if (cached && cached.surah && Array.isArray(cached.ayahs) && cached.ayahs.length > 0) {
        if (mp3Quran) {
          const timings = await fetchMp3QuranTimings(mp3Quran.readId, surahNumber);
          return {
            surah: cached.surah,
            reciterId,
            hasBismillahHeader: surahNumber !== 1 && surahNumber !== 9,
            ayahs: attachMp3QuranAudio(
              cached.ayahs,
              surahNumber,
              mp3Quran.serverBase,
              timings
            ),
          };
        }

        return {
          surah: cached.surah,
          reciterId,
          hasBismillahHeader: surahNumber !== 1 && surahNumber !== 9,
          ayahs: cached.ayahs.map((a) => {
            const urls = buildAudioUrls(reciterId, a.number, surahNumber, a.numberInSurah);
            return {
              ...a,
              audioUrl: urls.primary,
              audioFallbacks: urls.fallbacks,
            };
          }),
        };
      }
    }
  } catch {
    // Fallback to fresh API fetch
  }

  const usesExternalAudio = Boolean(reciter.everyAyahSubfolder || mp3Quran);
  const editions = usesExternalAudio
    ? 'quran-uthmani,en.transliteration,en.sahih'
    : `quran-uthmani,en.transliteration,en.sahih,${encodeURIComponent(reciterId)}`;

  const url = `${API_BASE}/surah/${surahNumber}/editions/${editions}`;
  const [response, mp3Timings] = await Promise.all([
    fetch(url),
    mp3Quran ? fetchMp3QuranTimings(mp3Quran.readId, surahNumber) : Promise.resolve(null),
  ]);
  if (!response.ok) {
    throw new Error(`Unable to load Surah ${surahNumber} (HTTP ${response.status}).`);
  }

  const json = (await response.json()) as {
    code: number;
    data: AlQuranEditionBlock[];
  };

  const arabicBlock = json.data.find((d) => d.edition.identifier === 'quran-uthmani') ?? json.data[0];
  const translitBlock = json.data.find((d) => d.edition.identifier === 'en.transliteration');
  const englishBlock = json.data.find((d) => d.edition.identifier === 'en.sahih');
  const audioBlock = usesExternalAudio
    ? undefined
    : json.data.find((d) => d.edition.identifier === reciterId) ?? json.data[json.data.length - 1];

  const surah: SurahSummary = {
    number: arabicBlock.number,
    name: arabicBlock.name,
    englishName: arabicBlock.englishName,
    englishNameTranslation: arabicBlock.englishNameTranslation,
    numberOfAyahs: arabicBlock.numberOfAyahs,
    revelationType: arabicBlock.revelationType,
  };

  const baseAyahs = arabicBlock.ayahs.map((a, idx) => {
    const tr = translitBlock?.ayahs[idx];
    const en = englishBlock?.ayahs[idx];
    return {
      number: a.number,
      numberInSurah: a.numberInSurah,
      arabicText: cleanArabicText(a.text, surahNumber, a.numberInSurah),
      transliterationText: tr?.text?.trim() ?? '',
      translationText: en?.text?.trim() ?? '',
      juz: a.juz,
      page: a.page,
    };
  });

  const ayahs: QuranAyah[] =
    mp3Quran && mp3Timings
      ? attachMp3QuranAudio(baseAyahs, surahNumber, mp3Quran.serverBase, mp3Timings)
      : baseAyahs.map((base, idx) => {
          const au = audioBlock?.ayahs[idx];
          const fallbackUrls = buildAudioUrls(
            reciterId,
            base.number,
            surahNumber,
            base.numberInSurah
          );
          return {
            ...base,
            audioUrl: usesExternalAudio ? fallbackUrls.primary : au?.audio || fallbackUrls.primary,
            audioFallbacks:
              !usesExternalAudio && au?.audioSecondary && au.audioSecondary.length > 0
                ? au.audioSecondary
                : fallbackUrls.fallbacks,
          };
        });

  // Cache the text + metadata locally (keep storage light by omitting huge surahs only if quota hit)
  try {
    const toCache: CachedSurahBase = {
      surah,
      ayahs: ayahs.map(
        ({
          number,
          numberInSurah,
          arabicText,
          transliterationText,
          translationText,
          juz,
          page,
        }) => ({
          number,
          numberInSurah,
          arabicText,
          transliterationText,
          translationText,
          juz,
          page,
        })
      ),
    };
    localStorage.setItem(`${SURAH_TEXT_CACHE_PREFIX}${surahNumber}`, JSON.stringify(toCache));
  } catch {
    // Ignore localStorage quota limits gracefully
  }

  return {
    surah,
    reciterId,
    ayahs,
    hasBismillahHeader: surahNumber !== 1 && surahNumber !== 9,
  };
}
