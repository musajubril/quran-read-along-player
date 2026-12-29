import { ALLOWED_SPEEDS } from './progressStore';
import type { PlaybackSpeed } from '../types';
import type {
  AppMode,
  QuranReadingProgress,
  SurahProgressMap,
} from '../types/quran';
import { DEFAULT_ARABIC_FONT_ID, type ArabicFontId } from '../data/arabicFonts';
import { DEFAULT_RECITER_ID } from '../services/quranApi';

const QURAN_PROGRESS_KEY = 'quran_builtin_progress_v1';
const QURAN_SURAH_MAP_KEY = 'quran_builtin_surah_map_v1';
const APP_MODE_KEY = 'quran_player_active_mode_v1';

const VALID_FONT_SIZES = new Set(['sm', 'md', 'lg', 'xl']);
const VALID_ARABIC_FONTS = new Set([
  'amiri-quran',
  'scheherazade',
  'noto-naskh',
  'lateef',
  'aref-ruqaa',
]);

export function loadSavedAppMode(): AppMode | null {
  try {
    const raw = localStorage.getItem(APP_MODE_KEY);
    if (raw === 'dashboard' || raw === 'quran' || raw === 'reels' || raw === 'local') {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAppMode(mode: AppMode): void {
  try {
    localStorage.setItem(APP_MODE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export function loadQuranProgress(): QuranReadingProgress | null {
  try {
    const raw = localStorage.getItem(QURAN_PROGRESS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QuranReadingProgress>;
    if (!parsed || typeof parsed.surahNumber !== 'number' || parsed.surahNumber < 1) {
      return null;
    }

    return {
      reciterId:
        typeof parsed.reciterId === 'string' && parsed.reciterId
          ? parsed.reciterId
          : DEFAULT_RECITER_ID,
      surahNumber: parsed.surahNumber,
      surahEnglishName:
        typeof parsed.surahEnglishName === 'string'
          ? parsed.surahEnglishName
          : `Surah ${parsed.surahNumber}`,
      surahArabicName:
        typeof parsed.surahArabicName === 'string' ? parsed.surahArabicName : '',
      ayahNumberInSurah:
        typeof parsed.ayahNumberInSurah === 'number' && parsed.ayahNumberInSurah >= 1
          ? parsed.ayahNumberInSurah
          : 1,
      totalAyahs:
        typeof parsed.totalAyahs === 'number' && parsed.totalAyahs >= 1
          ? parsed.totalAyahs
          : 1,
      playbackRate:
        typeof parsed.playbackRate === 'number' &&
        ALLOWED_SPEEDS.includes(parsed.playbackRate as PlaybackSpeed)
          ? (parsed.playbackRate as PlaybackSpeed)
          : 1,
      showTransliteration:
        typeof parsed.showTransliteration === 'boolean' ? parsed.showTransliteration : true,
      showTranslation:
        typeof parsed.showTranslation === 'boolean' ? parsed.showTranslation : true,
      arabicFontSize:
        typeof parsed.arabicFontSize === 'string' && VALID_FONT_SIZES.has(parsed.arabicFontSize)
          ? (parsed.arabicFontSize as QuranReadingProgress['arabicFontSize'])
          : 'md',
      arabicFont:
        typeof parsed.arabicFont === 'string' && VALID_ARABIC_FONTS.has(parsed.arabicFont)
          ? (parsed.arabicFont as ArabicFontId)
          : DEFAULT_ARABIC_FONT_ID,
      completedSurahs: Array.isArray(parsed.completedSurahs)
        ? parsed.completedSurahs.filter((n): n is number => typeof n === 'number')
        : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveQuranProgress(progress: QuranReadingProgress): void {
  try {
    localStorage.setItem(QURAN_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota errors
  }
}

export function clearQuranProgress(): void {
  try {
    localStorage.removeItem(QURAN_PROGRESS_KEY);
    localStorage.removeItem(QURAN_SURAH_MAP_KEY);
  } catch {
    // Ignore
  }
}

export function loadSurahProgressMap(): SurahProgressMap {
  try {
    const raw = localStorage.getItem(QURAN_SURAH_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as SurahProgressMap;
  } catch {
    return {};
  }
}

export function saveSurahAyahProgress(
  surahNumber: number,
  ayahNumberInSurah: number,
  totalAyahs: number
): SurahProgressMap {
  const map = loadSurahProgressMap();
  map[surahNumber] = {
    ayahNumberInSurah,
    totalAyahs,
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(QURAN_SURAH_MAP_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
  return map;
}
