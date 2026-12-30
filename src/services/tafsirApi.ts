export type TafsirEditionSlug =
  | 'en-tafsir-al-mukhtasar'
  | 'en-tafisr-ibn-kathir'
  | 'en-tafsir-maarif-ul-quran'
  | 'en-al-jalalayn'
  | 'ar-tafsir-as-saadi';

export interface TafsirEditionOption {
  slug: TafsirEditionSlug;
  name: string;
  shortName: string;
  author: string;
  language: 'en' | 'ar';
  description: string;
}

export const DEFAULT_TAFSIR_EDITION: TafsirEditionSlug = 'en-tafsir-al-mukhtasar';

export const TAFSIR_EDITIONS: TafsirEditionOption[] = [
  {
    slug: 'en-tafsir-al-mukhtasar',
    name: 'Al-Mukhtasar (Concise)',
    shortName: 'Al-Mukhtasar',
    author: 'Tafsir Center for Quranic Studies',
    language: 'en',
    description: 'Clear, concise ayah-by-ayah explanation ideal for everyday reading.',
  },
  {
    slug: 'en-tafisr-ibn-kathir',
    name: 'Tafsir Ibn Kathir',
    shortName: 'Ibn Kathir',
    author: 'Hafiz Ibn Kathir',
    language: 'en',
    description: 'Classical hadith-rich commentary grounded in Quran, Sunnah & Companions.',
  },
  {
    slug: 'en-tafsir-maarif-ul-quran',
    name: "Ma'arif al-Qur'an",
    shortName: "Ma'arif al-Qur'an",
    author: 'Mufti Muhammad Shafi',
    language: 'en',
    description: 'Rich modern English commentary with historical context and lessons.',
  },
  {
    slug: 'en-al-jalalayn',
    name: 'Tafsir al-Jalalayn',
    shortName: 'Al-Jalalayn',
    author: 'Al-Mahalli & Al-Suyuti',
    language: 'en',
    description: 'Classic brief word-by-word explanation.',
  },
  {
    slug: 'ar-tafsir-as-saadi',
    name: 'تفسير السعدي (Arabic)',
    shortName: 'As-Sa’di (AR)',
    author: 'Shaykh Abdur-Rahman as-Sa’di',
    language: 'ar',
    description: 'Beloved Arabic commentary known for clarity and spiritual reflection.',
  },
];

export interface SurahContextSection {
  heading: string;
  paragraphs: string[];
}

export interface SurahHistoricalContext {
  surahNumber: number;
  shortText: string;
  source: string;
  sections: SurahContextSection[];
}

const TAFSIR_CDN_BASE = 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir';
const QURANCDN_BASE = 'https://api.qurancdn.com/api/v4';
const EDITION_PREF_KEY = 'quran_preferred_tafsir_v1';
const AYAH_CACHE_PREFIX = 'quran_tafsir_ayah_v1:';
const ASBAB_CACHE_PREFIX = 'quran_asbab_surah_v1:';
const CONTEXT_CACHE_PREFIX = 'quran_surah_ctx_v1:';

const ayahMemoryCache = new Map<string, string>();
const asbabMemoryCache = new Map<number, Record<number, string>>();
const contextMemoryCache = new Map<number, SurahHistoricalContext>();

export function loadPreferredTafsirEdition(): TafsirEditionSlug {
  try {
    const saved = localStorage.getItem(EDITION_PREF_KEY);
    if (saved && TAFSIR_EDITIONS.some((e) => e.slug === saved)) {
      return saved as TafsirEditionSlug;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_TAFSIR_EDITION;
}

export function savePreferredTafsirEdition(slug: TafsirEditionSlug): void {
  try {
    localStorage.setItem(EDITION_PREF_KEY, slug);
  } catch {
    // Ignore storage errors
  }
}

export function getTafsirEdition(slug: TafsirEditionSlug): TafsirEditionOption {
  return TAFSIR_EDITIONS.find((e) => e.slug === slug) ?? TAFSIR_EDITIONS[0];
}

function readStorageJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeStorageJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Evict older tafsir ayah cache entries if localStorage quota is tight
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(AYAH_CACHE_PREFIX)) {
          toRemove.push(k);
        }
      }
      toRemove.slice(0, Math.max(10, Math.ceil(toRemove.length / 2))).forEach((k) => {
        localStorage.removeItem(k);
      });
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore if private browsing / quota full
    }
  }
}

/**
 * Cleans up raw upstream tafsir strings (normalizes whitespace, strips any stray HTML tags safely).
 */
function normalizePlainText(raw: string): string {
  const withoutTags = raw.replace(/<[^>]+>/g, ' ');
  return withoutTags
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Fetches authentic verse-by-verse Tafsir for a single Ayah using lightweight per-ayah CDN files
 * (typically 1–17 KB instead of multi-MB Surah bundles), cached locally for offline revisit.
 */
export async function fetchAyahTafsir(
  editionSlug: TafsirEditionSlug,
  surahNumber: number,
  ayahNumber: number
): Promise<string> {
  const cacheKey = `${editionSlug}:${surahNumber}:${ayahNumber}`;
  const mem = ayahMemoryCache.get(cacheKey);
  if (mem !== undefined) return mem;

  const stored = readStorageJson<string>(`${AYAH_CACHE_PREFIX}${cacheKey}`);
  if (stored !== null) {
    ayahMemoryCache.set(cacheKey, stored);
    return stored;
  }

  const singleUrl = `${TAFSIR_CDN_BASE}/${editionSlug}/${surahNumber}/${ayahNumber}.json`;
  const res = await fetch(singleUrl);

  if (res.ok) {
    const json = (await res.json()) as { text?: string };
    const text = normalizePlainText(json.text ?? '');
    if (text) {
      ayahMemoryCache.set(cacheKey, text);
      writeStorageJson(`${AYAH_CACHE_PREFIX}${cacheKey}`, text);
      return text;
    }
  }

  // Fallback to whole-Surah file if an ayah is grouped with a neighboring verse
  const surahUrl = `${TAFSIR_CDN_BASE}/${editionSlug}/${surahNumber}.json`;
  const surahRes = await fetch(surahUrl);
  if (!surahRes.ok) {
    throw new Error('Could not load Tafsir for this verse right now.');
  }
  const surahJson = (await surahRes.json()) as
    | { ayahs?: Array<{ ayah: number; text?: string }> }
    | Array<{ ayah: number; text?: string }>;
  const list = Array.isArray(surahJson) ? surahJson : surahJson.ayahs ?? [];

  const exact = list.find((a) => a.ayah === ayahNumber);
  const text = normalizePlainText(exact?.text ?? '');
  ayahMemoryCache.set(cacheKey, text);
  if (text) {
    writeStorageJson(`${AYAH_CACHE_PREFIX}${cacheKey}`, text);
  }
  return text;
}

/**
 * Fetches authentic Asbab al-Nuzul (Occasions / Reasons of Revelation) by Imam Al-Wahidi
 * for a Surah once in the background (~10–141 KB). Returns a map of ayahNumber -> narration.
 * Surahs with no recorded verse-level incidents cleanly return `{}`.
 */
export async function fetchSurahAsbabAlNuzul(
  surahNumber: number
): Promise<Record<number, string>> {
  const mem = asbabMemoryCache.get(surahNumber);
  if (mem) return mem;

  const stored = readStorageJson<Record<number, string>>(`${ASBAB_CACHE_PREFIX}${surahNumber}`);
  if (stored) {
    asbabMemoryCache.set(surahNumber, stored);
    return stored;
  }

  try {
    const url = `${TAFSIR_CDN_BASE}/en-asbab-al-nuzul-by-al-wahidi/${surahNumber}.json`;
    const res = await fetch(url);
    if (!res.ok) {
      // 404 simply means Al-Wahidi recorded no separate incident for this Surah
      const empty: Record<number, string> = {};
      asbabMemoryCache.set(surahNumber, empty);
      return empty;
    }

    const json = (await res.json()) as
      | { ayahs?: Array<{ ayah: number; text?: string }> }
      | Array<{ ayah: number; text?: string }>;
    const list = Array.isArray(json) ? json : json.ayahs ?? [];

    const map: Record<number, string> = {};
    for (const entry of list) {
      const cleaned = normalizePlainText(entry.text ?? '');
      if (entry.ayah && cleaned) {
        map[entry.ayah] = map[entry.ayah] ? `${map[entry.ayah]}\n\n${cleaned}` : cleaned;
      }
    }

    asbabMemoryCache.set(surahNumber, map);
    writeStorageJson(`${ASBAB_CACHE_PREFIX}${surahNumber}`, map);
    return map;
  } catch {
    return {};
  }
}

/**
 * Safely parses QuranCDN chapter_info HTML into clean React-renderable sections
 * without ever using dangerouslySetInnerHTML.
 */
function parseChapterInfoHtml(html: string): SurahContextSection[] {
  if (!html.trim()) return [];
  if (typeof DOMParser === 'undefined') {
    return [{ heading: 'Surah Context', paragraphs: [normalizePlainText(html)] }];
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const sections: SurahContextSection[] = [];
  let current: SurahContextSection = { heading: 'Overview', paragraphs: [] };

  const pushCurrent = () => {
    if (current.paragraphs.length > 0) {
      sections.push(current);
    }
  };

  for (const node of Array.from(doc.body.children)) {
    const tag = node.tagName.toUpperCase();
    if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
      pushCurrent();
      const headingText = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      current = { heading: headingText || 'Background', paragraphs: [] };
    } else if (tag === 'UL' || tag === 'OL') {
      for (const li of Array.from(node.querySelectorAll('li'))) {
        const text = (li.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text) current.paragraphs.push(`• ${text}`);
      }
    } else {
      const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text) current.paragraphs.push(text);
    }
  }
  pushCurrent();

  if (sections.length === 0) {
    const plain = (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (plain) sections.push({ heading: 'Overview', paragraphs: [plain] });
  }
  return sections;
}

/**
 * Fetches Surah Historical Context & Life of the Prophet (ﷺ) at Revelation
 * from QuranCDN API v4 (Tafhim al-Qur'an chapter introductions).
 */
export async function fetchSurahContext(
  surahNumber: number
): Promise<SurahHistoricalContext> {
  const mem = contextMemoryCache.get(surahNumber);
  if (mem) return mem;

  const stored = readStorageJson<SurahHistoricalContext>(`${CONTEXT_CACHE_PREFIX}${surahNumber}`);
  if (stored) {
    contextMemoryCache.set(surahNumber, stored);
    return stored;
  }

  const res = await fetch(`${QURANCDN_BASE}/chapters/${surahNumber}/info?language=en`);
  if (!res.ok) {
    throw new Error('Unable to load Surah historical context right now.');
  }

  const payload = (await res.json()) as {
    chapter_info?: {
      short_text?: string;
      source?: string;
      text?: string;
    };
  };

  const info = payload.chapter_info;
  const parsed: SurahHistoricalContext = {
    surahNumber,
    shortText: (info?.short_text ?? '').trim(),
    source:
      info?.source?.trim() ||
      "Sayyid Abul Ala Maududi — Tafhim al-Qur'an (via Quran.com)",
    sections: parseChapterInfoHtml(info?.text ?? ''),
  };

  contextMemoryCache.set(surahNumber, parsed);
  writeStorageJson(`${CONTEXT_CACHE_PREFIX}${surahNumber}`, parsed);
  return parsed;
}
