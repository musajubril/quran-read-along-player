import type { ArabicFontId } from '../data/arabicFonts';
import type { PlaybackSpeed } from './index';

export type AppMode = 'dashboard' | 'quran' | 'reels' | 'local';

export interface SurahSummary {
  number: number;
  name: string; // Arabic name e.g. "سُورَةُ ٱلْفَاتِحَةِ"
  englishName: string; // e.g. "Al-Faatiha"
  englishNameTranslation: string; // e.g. "The Opening"
  numberOfAyahs: number;
  revelationType: 'Meccan' | 'Medinan' | string;
}

export interface QuranReciter {
  identifier: string; // e.g. "ar.alafasy"
  englishName: string; // e.g. "Mishary Rashid Alafasy"
  arabicName: string;
  style?: string;
  /** Optional EveryAyah subfolder when audio is served from everyayah.com instead of Islamic Network CDN */
  everyAyahSubfolder?: string;
}

export interface QuranAyah {
  /** Global ayah number (1–6236) */
  number: number;
  /** Ayah number within this Surah (1–N) */
  numberInSurah: number;
  /** Uthmani Arabic script text */
  arabicText: string;
  /** Latin phonetic transliteration */
  transliterationText: string;
  /** English Sahih International translation */
  translationText: string;
  /** Primary MP3 URL */
  audioUrl: string;
  /** Fallback lower-bitrate MP3 URLs */
  audioFallbacks: string[];
  juz: number;
  page: number;
}

export interface SurahDetail {
  surah: SurahSummary;
  reciterId: string;
  ayahs: QuranAyah[];
  hasBismillahHeader: boolean;
}

export interface QuranReadingProgress {
  reciterId: string;
  surahNumber: number;
  surahEnglishName: string;
  surahArabicName: string;
  ayahNumberInSurah: number;
  totalAyahs: number;
  playbackRate: PlaybackSpeed;
  showTransliteration: boolean;
  showTranslation: boolean;
  arabicFontSize: 'sm' | 'md' | 'lg' | 'xl';
  arabicFont?: ArabicFontId;
  completedSurahs: number[];
  updatedAt: number;
}

export interface SurahAyahProgressEntry {
  ayahNumberInSurah: number;
  totalAyahs: number;
  updatedAt: number;
}

export type SurahProgressMap = Record<number, SurahAyahProgressEntry>;

export interface AyahLoopState {
  startAyah: number | null;
  endAyah: number | null;
  active: boolean;
}
