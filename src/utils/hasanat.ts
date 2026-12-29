/**
 * Accurate Arabic base-letter counter for Quranic Hasanat calculation.
 *
 * Based on the authentic Hadith (Jami` at-Tirmidhi 2910):
 * "Whoever recites a letter from the Book of Allah will receive a good deed,
 * and a good deed is multiplied by ten."
 *
 * Strictly counts Arabic base letters (Alif through Ya, including Alif Wasla ٱ,
 * Hamza forms أ إ ؤ ئ ء, Ta Marbuta ة, and Alif Maqsura ى) while excluding
 * harakat/tashkeel diacritics, Quranic waqf stop marks, tatweel, and spaces.
 */

const ARABIC_BASE_LETTER_REGEX = /[\u0621-\u063A\u0641-\u064A\u0671]/g;
const DIACRITICS_AND_MARKS_REGEX = /[\uFEFF\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g;

export const HASANAT_PER_LETTER = 10;

export function countArabicLetters(arabicText: string): number {
  if (!arabicText) return 0;
  const stripped = arabicText.replace(DIACRITICS_AND_MARKS_REGEX, '');
  const matches = stripped.match(ARABIC_BASE_LETTER_REGEX);
  return matches ? matches.length : 0;
}

export function calculateHasanatFromText(arabicText: string): {
  letters: number;
  hasanat: number;
} {
  const letters = countArabicLetters(arabicText);
  return {
    letters,
    hasanat: letters * HASANAT_PER_LETTER,
  };
}

/**
 * Formats large Hasanat counts cleanly (e.g., 1,420 or 125,400).
 */
export function formatHasanat(value: number): string {
  return Math.max(0, Math.round(value)).toLocaleString();
}

/**
 * Compact format for small spaces like calendar badges (e.g., 1.4k, 12.5k).
 */
export function formatHasanatCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(Math.round(value));
}

/**
 * Returns local calendar date string YYYY-MM-DD (uses user's local timezone, not UTC).
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

/**
 * Returns today's Hijri date using the browser's built-in Islamic calendar formatter (100% offline).
 */
export function getTodayHijriDate(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    try {
      return new Intl.DateTimeFormat('en-u-ca-islamic', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date);
    } catch {
      return date.toLocaleDateString(undefined, {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }
}

export function getTimeGreeting(date: Date = new Date()): {
  salutation: string;
  subline: string;
  isNightWindow: boolean;
} {
  const hour = date.getHours();
  if (hour >= 4 && hour < 12) {
    return {
      salutation: 'Assalamu Alaikum',
      subline: 'Begin your morning with the remembrance and recitation of Allah.',
      isNightWindow: false,
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      salutation: 'Assalamu Alaikum',
      subline: 'Take a peaceful pause in your afternoon for a few verses.',
      isNightWindow: false,
    };
  }
  if (hour >= 17 && hour < 20) {
    return {
      salutation: 'Assalamu Alaikum',
      subline: 'Wind down your evening with calm, focused recitation.',
      isNightWindow: false,
    };
  }
  return {
    salutation: 'Assalamu Alaikum',
    subline: 'Before sleeping, remember your Sunnah night verses for protection and peace.',
    isNightWindow: true,
  };
}
