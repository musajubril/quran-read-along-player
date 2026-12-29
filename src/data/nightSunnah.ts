export type NightSunnahId =
  | 'ayatul-kursi'
  | 'baqarah-last-2'
  | 'al-ikhlas'
  | 'al-falaq'
  | 'an-nas'
  | 'al-mulk'
  | 'as-sajdah';

export interface NightSunnahItem {
  id: NightSunnahId;
  title: string;
  arabicTitle: string;
  referenceLabel: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  /** Sunnah recommended repetition count (3x for the Three Quls, 1x for others) */
  recommendedRepeats: number;
  /** Core protection verses vs extended nightly chapters */
  tier: 'core' | 'chapter';
  virtueNote: string;
  /** Approximate Arabic letter count (used for quick estimates & manual completion) */
  estimatedLetters: number;
}

export const NIGHT_SUNNAH_ITEMS: NightSunnahItem[] = [
  {
    id: 'ayatul-kursi',
    title: 'Ayatul Kursi',
    arabicTitle: 'آيَةُ الكُرْسِيّ',
    referenceLabel: 'Al-Baqarah 2:255',
    surahNumber: 2,
    startAyah: 255,
    endAyah: 255,
    recommendedRepeats: 1,
    tier: 'core',
    virtueNote: 'A guardian from Allah remains with you throughout the night (Bukhari 5010).',
    estimatedLetters: 170,
  },
  {
    id: 'baqarah-last-2',
    title: 'Last Two Verses of Al-Baqarah',
    arabicTitle: 'خَوَاتِيمُ البَقَرَةِ',
    referenceLabel: 'Al-Baqarah 2:285–286',
    surahNumber: 2,
    startAyah: 285,
    endAyah: 286,
    recommendedRepeats: 1,
    tier: 'core',
    virtueNote: 'Whoever recites them at night, they will suffice him (Bukhari 5009).',
    estimatedLetters: 342,
  },
  {
    id: 'al-ikhlas',
    title: 'Surah Al-Ikhlas',
    arabicTitle: 'سُورَةُ الإِخْلَاصِ',
    referenceLabel: 'Surah 112 · 3×',
    surahNumber: 112,
    startAyah: 1,
    endAyah: 4,
    recommendedRepeats: 3,
    tier: 'core',
    virtueNote: 'Recited three times into the palms before sleeping (Bukhari 5017).',
    estimatedLetters: 47,
  },
  {
    id: 'al-falaq',
    title: 'Surah Al-Falaq',
    arabicTitle: 'سُورَةُ الفَلَقِ',
    referenceLabel: 'Surah 113 · 3×',
    surahNumber: 113,
    startAyah: 1,
    endAyah: 5,
    recommendedRepeats: 3,
    tier: 'core',
    virtueNote: 'Seeking refuge in the Lord of daybreak before sleep (Bukhari 5017).',
    estimatedLetters: 71,
  },
  {
    id: 'an-nas',
    title: 'Surah An-Nas',
    arabicTitle: 'سُورَةُ النَّاسِ',
    referenceLabel: 'Surah 114 · 3×',
    surahNumber: 114,
    startAyah: 1,
    endAyah: 6,
    recommendedRepeats: 3,
    tier: 'core',
    virtueNote: 'Seeking refuge in the Lord of mankind before sleep (Bukhari 5017).',
    estimatedLetters: 80,
  },
  {
    id: 'al-mulk',
    title: 'Surah Al-Mulk',
    arabicTitle: 'سُورَةُ المُلْكِ',
    referenceLabel: 'Surah 67 · 30 Ayahs',
    surahNumber: 67,
    startAyah: 1,
    endAyah: 30,
    recommendedRepeats: 1,
    tier: 'chapter',
    virtueNote: 'Thirty verses that intercede and protect from the punishment of the grave (Tirmidhi 2891).',
    estimatedLetters: 1316,
  },
  {
    id: 'as-sajdah',
    title: 'Surah As-Sajdah',
    arabicTitle: 'سُورَةُ السَّجْدَةِ',
    referenceLabel: 'Surah 32 · 30 Ayahs',
    surahNumber: 32,
    startAyah: 1,
    endAyah: 30,
    recommendedRepeats: 1,
    tier: 'chapter',
    virtueNote: 'The Prophet (ﷺ) would not sleep until reciting As-Sajdah and Al-Mulk (Tirmidhi 2892).',
    estimatedLetters: 1523,
  },
];

export const CORE_NIGHT_SUNNAH_IDS: NightSunnahId[] = NIGHT_SUNNAH_ITEMS.filter(
  (i) => i.tier === 'core'
).map((i) => i.id);

export const ALL_NIGHT_SUNNAH_IDS: NightSunnahId[] = NIGHT_SUNNAH_ITEMS.map((i) => i.id);

export function getNightSunnahItem(id: NightSunnahId): NightSunnahItem {
  return NIGHT_SUNNAH_ITEMS.find((i) => i.id === id) ?? NIGHT_SUNNAH_ITEMS[0];
}
