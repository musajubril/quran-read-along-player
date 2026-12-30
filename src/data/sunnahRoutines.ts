import type { FardPrayerId, PrayerScheduleSnapshot } from '../services/prayerTimes';

export interface RoutineSegment {
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  label?: string;
}

export interface SunnahRoutineSpec {
  id: string;
  category: 'daily' | 'fard' | 'weekly';
  title: string;
  arabicTitle: string;
  referenceLabel: string;
  whenLabel: string;
  virtueNote: string;
  segments: RoutineSegment[];
  recommendedRepeats: number;
  /** Estimated Arabic letters per single pass (for manual check-off Hasanat credit) */
  estimatedLetters: number;
  /** Optional chapter (for Weekly Jumu'ah essential vs full preset) */
  isOptional?: boolean;
  /** Which Fard prayer this item belongs to (for post-Fard routines) */
  fardPrayer?: FardPrayerId;
}

export const FARD_PRAYERS: Array<{
  id: FardPrayerId;
  label: string;
  arabic: string;
}> = [
  { id: 'fajr', label: 'Fajr', arabic: 'الفجر' },
  { id: 'dhuhr', label: 'Dhuhr', arabic: 'الظهر' },
  { id: 'asr', label: 'Asr', arabic: 'العصر' },
  { id: 'maghrib', label: 'Maghrib', arabic: 'المغرب' },
  { id: 'isha', label: 'Isha', arabic: 'العشاء' },
];

// ============================================================================
// Weekly Jumu'ah (Friday) Sunnah Routine — Active Thu Maghrib -> Fri Maghrib
// ============================================================================

export type WeeklyJumuahId =
  | 'kahf'
  | 'friday-sajdah'
  | 'friday-insan'
  | 'friday-ala'
  | 'friday-ghashiyah';

export type WeeklyGoalPreset = 'essential' | 'complete';

export const WEEKLY_JUMUAH_ITEMS: Array<SunnahRoutineSpec & { id: WeeklyJumuahId }> = [
  {
    id: 'kahf',
    category: 'weekly',
    title: 'Surah Al-Kahf',
    arabicTitle: 'سُورَةُ الكَهف',
    referenceLabel: 'Surah 18 · 110 Ayahs',
    whenLabel: 'Thursday Maghrib → Friday Maghrib',
    virtueNote:
      'Whoever recites Surah Al-Kahf on Friday will have a light shining for him between the two Fridays (Al-Hakim / Al-Bayhaqi, Sahih).',
    segments: [{ surahNumber: 18, startAyah: 1, endAyah: 110 }],
    recommendedRepeats: 1,
    estimatedLetters: 6425,
    isOptional: false,
  },
  {
    id: 'friday-sajdah',
    category: 'weekly',
    title: 'Surah As-Sajdah',
    arabicTitle: 'سُورَةُ السَّجدَة',
    referenceLabel: 'Surah 32 · 30 Ayahs',
    whenLabel: 'Friday Fajr Sunnah',
    virtueNote:
      'The Prophet (ﷺ) used to recite Surah As-Sajdah and Surah Al-Insan in the Fajr prayer on Friday (Bukhari 891).',
    segments: [{ surahNumber: 32, startAyah: 1, endAyah: 30 }],
    recommendedRepeats: 1,
    estimatedLetters: 1523,
    isOptional: true,
  },
  {
    id: 'friday-insan',
    category: 'weekly',
    title: 'Surah Al-Insan',
    arabicTitle: 'سُورَةُ الإِنسَان',
    referenceLabel: 'Surah 76 · 31 Ayahs',
    whenLabel: 'Friday Fajr Sunnah',
    virtueNote:
      'Paired with Surah As-Sajdah in the Prophet’s (ﷺ) Friday Fajr prayer (Bukhari 891, Muslim 880).',
    segments: [{ surahNumber: 76, startAyah: 1, endAyah: 31 }],
    recommendedRepeats: 1,
    estimatedLetters: 1065,
    isOptional: true,
  },
  {
    id: 'friday-ala',
    category: 'weekly',
    title: "Surah Al-A'la",
    arabicTitle: 'سُورَةُ الأَعلَى',
    referenceLabel: 'Surah 87 · 19 Ayahs',
    whenLabel: "Jumu'ah Prayer Sunnah",
    virtueNote:
      "The Prophet (ﷺ) regularly recited Surah Al-A'la and Surah Al-Ghashiyah in the Friday prayer (Muslim 878).",
    segments: [{ surahNumber: 87, startAyah: 1, endAyah: 19 }],
    recommendedRepeats: 1,
    estimatedLetters: 293,
    isOptional: true,
  },
  {
    id: 'friday-ghashiyah',
    category: 'weekly',
    title: 'Surah Al-Ghashiyah',
    arabicTitle: 'سُورَةُ الغَاشِيَة',
    referenceLabel: 'Surah 88 · 26 Ayahs',
    whenLabel: "Jumu'ah Prayer Sunnah",
    virtueNote:
      "Recited with Surah Al-A'la in Friday and Eid prayers as a reminder of reflection and the Hereafter (Muslim 878).",
    segments: [{ surahNumber: 88, startAyah: 1, endAyah: 26 }],
    recommendedRepeats: 1,
    estimatedLetters: 378,
    isOptional: true,
  },
];

export const ESSENTIAL_WEEKLY_IDS: WeeklyJumuahId[] = ['kahf'];
export const ALL_WEEKLY_IDS: WeeklyJumuahId[] = WEEKLY_JUMUAH_ITEMS.map((i) => i.id);

export function getRequiredWeeklyIds(preset: WeeklyGoalPreset): WeeklyJumuahId[] {
  return preset === 'complete' ? ALL_WEEKLY_IDS : ESSENTIAL_WEEKLY_IDS;
}

export function getWeeklyJumuahItem(id: WeeklyJumuahId) {
  return WEEKLY_JUMUAH_ITEMS.find((item) => item.id === id) ?? WEEKLY_JUMUAH_ITEMS[0];
}

// ============================================================================
// Daily Sunnah Routines (All 5 Schedules — Prayer-Time Aware!)
// ============================================================================

export type TimedDailyRoutineId =
  | 'waking-al-imran'
  | 'fajr-sunnah-kafirun-ikhlas'
  | 'morning-quls'
  | 'evening-quls'
  | 'maghrib-sunnah-kafirun-ikhlas'
  | 'daily-ikhlas-10';

export const TIMED_DAILY_ROUTINES: Record<TimedDailyRoutineId, SunnahRoutineSpec> = {
  'waking-al-imran': {
    id: 'waking-al-imran',
    category: 'daily',
    title: 'Last 10 Verses of Al-Imran',
    arabicTitle: 'أَوَاخِرُ آلِ عِمرَان',
    referenceLabel: 'Al-Imran 3:190–200',
    whenLabel: 'Upon waking up',
    virtueNote:
      'Reflecting on creation and starting the morning with remembrance (Bukhari 4569).',
    segments: [{ surahNumber: 3, startAyah: 190, endAyah: 200 }],
    recommendedRepeats: 1,
    estimatedLetters: 938,
  },
  'fajr-sunnah-kafirun-ikhlas': {
    id: 'fajr-sunnah-kafirun-ikhlas',
    category: 'daily',
    title: 'Al-Kafirun & Al-Ikhlas (Fajr Sunnah)',
    arabicTitle: 'الكَافِرُون وَالإِخلَاص',
    referenceLabel: 'Surahs 109 & 112',
    whenLabel: "In the 2 Sunnah rak'ahs before Fajr",
    virtueNote:
      'A consistent Sunnah of the Prophet (ﷺ) to ground the start of the day in pure monotheism (Muslim 726).',
    segments: [
      { surahNumber: 109, startAyah: 1, endAyah: 6, label: 'Surah Al-Kafirun' },
      { surahNumber: 112, startAyah: 1, endAyah: 4, label: 'Surah Al-Ikhlas' },
    ],
    recommendedRepeats: 1,
    estimatedLetters: 142,
  },
  'morning-quls': {
    id: 'morning-quls',
    category: 'daily',
    title: 'Morning Three Quls (3×)',
    arabicTitle: 'المُعَوِّذَات صَبَاحًا',
    referenceLabel: 'Surahs 112, 113 & 114 · 3×',
    whenLabel: 'Morning (after Fajr)',
    virtueNote:
      'Seeking refuge and comprehensive protection — reciting them three times in the morning suffices you against everything (Abu Dawud 5082).',
    segments: [
      { surahNumber: 112, startAyah: 1, endAyah: 4, label: 'Surah Al-Ikhlas' },
      { surahNumber: 113, startAyah: 1, endAyah: 5, label: 'Surah Al-Falaq' },
      { surahNumber: 114, startAyah: 1, endAyah: 6, label: 'Surah An-Nas' },
    ],
    recommendedRepeats: 3,
    estimatedLetters: 198,
  },
  'evening-quls': {
    id: 'evening-quls',
    category: 'daily',
    title: 'Evening Three Quls (3×)',
    arabicTitle: 'المُعَوِّذَات مَسَاءً',
    referenceLabel: 'Surahs 112, 113 & 114 · 3×',
    whenLabel: 'Evening (Asr → Night)',
    virtueNote:
      'Seeking refuge and comprehensive protection — reciting them three times in the evening suffices you against everything (Abu Dawud 5082).',
    segments: [
      { surahNumber: 112, startAyah: 1, endAyah: 4, label: 'Surah Al-Ikhlas' },
      { surahNumber: 113, startAyah: 1, endAyah: 5, label: 'Surah Al-Falaq' },
      { surahNumber: 114, startAyah: 1, endAyah: 6, label: 'Surah An-Nas' },
    ],
    recommendedRepeats: 3,
    estimatedLetters: 198,
  },
  'maghrib-sunnah-kafirun-ikhlas': {
    id: 'maghrib-sunnah-kafirun-ikhlas',
    category: 'daily',
    title: 'Al-Kafirun & Al-Ikhlas (Maghrib Sunnah)',
    arabicTitle: 'الكَافِرُون وَالإِخلَاص',
    referenceLabel: 'Surahs 109 & 112',
    whenLabel: "In the 2 Sunnah rak'ahs after Maghrib",
    virtueNote:
      'A consistent Sunnah of the Prophet (ﷺ) to ground the end of the day in pure monotheism (Tirmidhi 431).',
    segments: [
      { surahNumber: 109, startAyah: 1, endAyah: 6, label: 'Surah Al-Kafirun' },
      { surahNumber: 112, startAyah: 1, endAyah: 4, label: 'Surah Al-Ikhlas' },
    ],
    recommendedRepeats: 1,
    estimatedLetters: 142,
  },
  'daily-ikhlas-10': {
    id: 'daily-ikhlas-10',
    category: 'daily',
    title: 'Surah Al-Ikhlas × 10',
    arabicTitle: 'سُورَةُ الإِخلَاص × ١٠',
    referenceLabel: 'Surah 112 · 10×',
    whenLabel: 'Anytime during the day',
    virtueNote:
      'Equal to a third of the Quran; reciting it ten times carries the reward of a house in Paradise (Ahmad, Sahih al-Jami 6472).',
    segments: [{ surahNumber: 112, startAyah: 1, endAyah: 4 }],
    recommendedRepeats: 10,
    estimatedLetters: 47,
  },
};

export function getFardKursiId(prayer: FardPrayerId): string {
  return `fard-kursi-${prayer}`;
}

export function getFardQulsId(prayer: FardPrayerId): string {
  return `fard-quls-${prayer}`;
}

export function buildFardKursiRoutine(prayer: FardPrayerId): SunnahRoutineSpec {
  const meta = FARD_PRAYERS.find((p) => p.id === prayer) ?? FARD_PRAYERS[0];
  return {
    id: getFardKursiId(prayer),
    category: 'fard',
    fardPrayer: prayer,
    title: `Ayat al-Kursi · After ${meta.label}`,
    arabicTitle: 'آيَةُ الكُرسِي',
    referenceLabel: 'Al-Baqarah 2:255 · 1×',
    whenLabel: `After ${meta.label} obligatory (Fard) prayer`,
    virtueNote:
      'Nothing stands between the reciter and Paradise except death (An-Nasa’i, Sahih).',
    segments: [{ surahNumber: 2, startAyah: 255, endAyah: 255 }],
    recommendedRepeats: 1,
    estimatedLetters: 170,
  };
}

export function buildFardQulsRoutine(prayer: FardPrayerId): SunnahRoutineSpec {
  const meta = FARD_PRAYERS.find((p) => p.id === prayer) ?? FARD_PRAYERS[0];
  return {
    id: getFardQulsId(prayer),
    category: 'fard',
    fardPrayer: prayer,
    title: `Three Quls · After ${meta.label}`,
    arabicTitle: 'المُعَوِّذَات',
    referenceLabel: 'Surahs 112, 113 & 114 · 1×',
    whenLabel: `Once after ${meta.label} obligatory (Fard) prayer`,
    virtueNote:
      'Seeking refuge and comprehensive protection after every obligatory prayer (Abu Dawud 1523).',
    segments: [
      { surahNumber: 112, startAyah: 1, endAyah: 4, label: 'Surah Al-Ikhlas' },
      { surahNumber: 113, startAyah: 1, endAyah: 5, label: 'Surah Al-Falaq' },
      { surahNumber: 114, startAyah: 1, endAyah: 6, label: 'Surah An-Nas' },
    ],
    recommendedRepeats: 1,
    estimatedLetters: 198,
  };
}

export function resolveDailyRoutineById(routineId: string): SunnahRoutineSpec | null {
  if (routineId in TIMED_DAILY_ROUTINES) {
    return TIMED_DAILY_ROUTINES[routineId as TimedDailyRoutineId];
  }
  if (routineId.startsWith('fard-kursi-')) {
    const p = routineId.replace('fard-kursi-', '') as FardPrayerId;
    if (FARD_PRAYERS.some((fp) => fp.id === p)) return buildFardKursiRoutine(p);
  }
  if (routineId.startsWith('fard-quls-')) {
    const p = routineId.replace('fard-quls-', '') as FardPrayerId;
    if (FARD_PRAYERS.some((fp) => fp.id === p)) return buildFardQulsRoutine(p);
  }
  return null;
}

/**
 * Returns the time-sensitive daily Sunnah routines currently active for the user's
 * local prayer window (excluding Post-Fard & Anytime Al-Ikhlas x10, which have
 * their own dedicated blocks).
 */
export function getActiveTimedDailyRoutines(
  schedule: PrayerScheduleSnapshot
): SunnahRoutineSpec[] {
  const active: SunnahRoutineSpec[] = [];
  if (schedule.isWakingMorningWindow) {
    active.push(TIMED_DAILY_ROUTINES['waking-al-imran']);
  }
  if (schedule.isFajrSunnahWindow) {
    active.push(TIMED_DAILY_ROUTINES['fajr-sunnah-kafirun-ikhlas']);
  }
  if (schedule.isMorningQulsWindow) {
    active.push(TIMED_DAILY_ROUTINES['morning-quls']);
  }
  if (schedule.isMaghribSunnahWindow) {
    active.push(TIMED_DAILY_ROUTINES['maghrib-sunnah-kafirun-ikhlas']);
  }
  if (schedule.isEveningQulsWindow) {
    active.push(TIMED_DAILY_ROUTINES['evening-quls']);
  }
  return active;
}
