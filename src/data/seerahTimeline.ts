export type SeerahEraId =
  | 'early-makkan'
  | 'middle-makkan'
  | 'late-makkan'
  | 'early-madinan'
  | 'late-madinan';

export interface SeerahEraInfo {
  id: SeerahEraId;
  shortLabel: string;
  label: string;
  city: 'Makkah' | 'Madinah';
  yearsLabel: string;
  missionYears: string;
  orderRange: [number, number];
  summary: string;
  keyEvents: string[];
}

export const SEERAH_ERAS: SeerahEraInfo[] = [
  {
    id: 'early-makkan',
    shortLabel: 'Early Makkan',
    label: 'Early Makkan Era',
    city: 'Makkah',
    yearsLabel: '~610–615 CE',
    missionYears: 'Years 1–5 of Prophethood',
    orderRange: [1, 48],
    summary:
      'Beginning with the first revelation in Cave Hira, the Prophet (ﷺ) called privately and then openly to pure monotheism while the earliest believers endured mockery, social pressure, and early persecution in Makkah.',
    keyEvents: [
      'First revelation in Cave Hira (Al-Alaq)',
      'Quiet call among family & close Companions',
      'Open proclamation at Mount Safa',
      'First migration to Abyssinia (Habashah)',
    ],
  },
  {
    id: 'middle-makkan',
    shortLabel: 'Middle Makkan',
    label: 'Middle Makkan Era',
    city: 'Makkah',
    yearsLabel: '~615–619 CE',
    missionYears: 'Years 6–9 of Prophethood',
    orderRange: [49, 70],
    summary:
      'Opposition intensified into the three-year boycott of Banu Hashim and the Year of Sorrow (the passing of Khadijah RA and Abu Talib). Revelations comforted the Prophet (ﷺ) through the stories of earlier Prophets.',
    keyEvents: [
      'Acceptance of Islam by Hamzah & Umar (RA)',
      'Boycott of Banu Hashim in Shi’b Abi Talib',
      'Year of Sorrow (passing of Khadijah RA & Abu Talib)',
      'Parables & resilience of earlier Messengers',
    ],
  },
  {
    id: 'late-makkan',
    shortLabel: 'Late Makkan',
    label: 'Late Makkan Era',
    city: 'Makkah',
    yearsLabel: '~619–622 CE',
    missionYears: 'Years 10–13 of Prophethood',
    orderRange: [71, 86],
    summary:
      'After the painful journey to Ta’if, Allah honored the Prophet (ﷺ) with the Night Journey (Isra & Mi’raj) and opened hearts in Yathrib (Madinah) through the Pledges of Aqabah, leading to the Hijrah.',
    keyEvents: [
      'Journey to Ta’if',
      'Al-Isra & Al-Mi’raj (Night Journey & Ascension)',
      'First & Second Pledges of Aqabah',
      'Preparation for the Hijrah to Madinah',
    ],
  },
  {
    id: 'early-madinan',
    shortLabel: 'Early Madinan',
    label: 'Early Madinan Era',
    city: 'Madinah',
    yearsLabel: '~622–627 CE',
    missionYears: 'Years 1–5 AH',
    orderRange: [87, 100],
    summary:
      'Following the Hijrah, the Prophet (ﷺ) built the brotherhood of the Muhajirun and Ansar, established community guidance and worship laws, and defended Madinah through the trials of Badr, Uhud, and the Trench.',
    keyEvents: [
      'Building Masjid an-Nabawi & Brotherhood',
      'Change of the Qiblah toward the Ka’bah',
      'Battles of Badr (2 AH) & Uhud (3 AH)',
      'Battle of the Trench / Al-Ahzab (5 AH)',
    ],
  },
  {
    id: 'late-madinan',
    shortLabel: 'Late Madinan',
    label: 'Late Madinan Era',
    city: 'Madinah',
    yearsLabel: '~627–632 CE',
    missionYears: 'Years 6–10 AH',
    orderRange: [101, 114],
    summary:
      'Marked by the Treaty of Hudaybiyyah, the peaceful Conquest of Makkah, delegations entering Islam across Arabia, and the Farewell Pilgrimage completing the revelation of the Quran.',
    keyEvents: [
      'Treaty of Hudaybiyyah (6 AH)',
      'Conquest of Makkah (8 AH)',
      'Expedition of Tabuk (9 AH)',
      'Farewell Pilgrimage & completion of the Deen (10 AH)',
    ],
  },
];

/**
 * Authentic Egyptian / Al-Azhar chronological revelation order for all 114 Surahs
 * (same scholarly ordering used by Quran.com and Tanzil.net).
 */
export const SURAH_REVELATION_ORDER: Record<number, number> = {
  1: 5, 2: 87, 3: 89, 4: 92, 5: 112, 6: 55, 7: 39, 8: 88, 9: 113, 10: 51,
  11: 52, 12: 53, 13: 96, 14: 72, 15: 54, 16: 70, 17: 50, 18: 69, 19: 44, 20: 45,
  21: 73, 22: 103, 23: 74, 24: 102, 25: 42, 26: 47, 27: 48, 28: 49, 29: 85, 30: 84,
  31: 57, 32: 75, 33: 90, 34: 58, 35: 43, 36: 41, 37: 56, 38: 38, 39: 59, 40: 60,
  41: 61, 42: 62, 43: 63, 44: 64, 45: 65, 46: 66, 47: 95, 48: 111, 49: 106, 50: 34,
  51: 67, 52: 76, 53: 23, 54: 37, 55: 97, 56: 46, 57: 94, 58: 105, 59: 101, 60: 91,
  61: 109, 62: 110, 63: 104, 64: 108, 65: 99, 66: 107, 67: 77, 68: 2, 69: 78, 70: 79,
  71: 71, 72: 40, 73: 3, 74: 4, 75: 31, 76: 98, 77: 33, 78: 80, 79: 81, 80: 24,
  81: 7, 82: 82, 83: 86, 84: 83, 85: 27, 86: 36, 87: 8, 88: 68, 89: 10, 90: 35,
  91: 26, 92: 9, 93: 11, 94: 12, 95: 28, 96: 1, 97: 25, 98: 100, 99: 93, 100: 14,
  101: 30, 102: 16, 103: 13, 104: 32, 105: 19, 106: 29, 107: 17, 108: 15, 109: 18, 110: 114,
  111: 6, 112: 22, 113: 20, 114: 21,
};

export function getSurahRevelationOrder(surahNumber: number): number {
  return SURAH_REVELATION_ORDER[surahNumber] ?? surahNumber;
}

export function getSurahSeerahEra(surahNumber: number): SeerahEraInfo {
  const order = getSurahRevelationOrder(surahNumber);
  return (
    SEERAH_ERAS.find(
      (era) => order >= era.orderRange[0] && order <= era.orderRange[1]
    ) ?? SEERAH_ERAS[0]
  );
}
