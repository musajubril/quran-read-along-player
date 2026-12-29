export type ReelThemeId =
  | 'rainy-midnight'
  | 'emerald-sanctuary'
  | 'desert-twilight'
  | 'starry-fajr'
  | 'warm-parchment'
  | 'custom-image';

export type ReelAspectRatio = '9:16' | '1:1' | '16:9';

export interface ReelTheme {
  id: ReelThemeId;
  name: string;
  subtitle: string;
  previewGradient: string;
  bgStops: [string, string, string];
  textPrimary: string;
  textSecondary: string;
  accentColor: string;
  dividerColor: string;
  artwork: 'umbrella-rain' | 'lantern-motes' | 'desert-dunes' | 'mosque-stars' | 'parchment-ornament' | 'custom';
}

export const REEL_THEMES: ReelTheme[] = [
  {
    id: 'rainy-midnight',
    name: 'Rainy Indigo',
    subtitle: 'Watercolor navy + gentle rain & umbrella',
    previewGradient: 'linear-gradient(160deg, #274463 0%, #1c344f 55%, #16283d 100%)',
    bgStops: ['#2c4d6f', '#213c59', '#16293f'],
    textPrimary: '#f7fafc',
    textSecondary: 'rgba(240, 246, 252, 0.88)',
    accentColor: '#dbeafe',
    dividerColor: 'rgba(226, 238, 248, 0.55)',
    artwork: 'umbrella-rain',
  },
  {
    id: 'emerald-sanctuary',
    name: 'Emerald Sanctuary',
    subtitle: 'Deep Masjid emerald + golden light motes',
    previewGradient: 'linear-gradient(160deg, #164041 0%, #0f2f30 55%, #0a2021 100%)',
    bgStops: ['#194a4b', '#103435', '#0a2122'],
    textPrimary: '#fbf8f1',
    textSecondary: 'rgba(246, 240, 228, 0.88)',
    accentColor: '#e5be73',
    dividerColor: 'rgba(229, 190, 115, 0.55)',
    artwork: 'lantern-motes',
  },
  {
    id: 'desert-twilight',
    name: 'Desert Twilight',
    subtitle: 'Dusk violet-to-amber sky + crescent & dunes',
    previewGradient: 'linear-gradient(160deg, #242142 0%, #4b3252 55%, #8a5649 100%)',
    bgStops: ['#222042', '#4a3252', '#7a4b43'],
    textPrimary: '#fffaf2',
    textSecondary: 'rgba(255, 245, 232, 0.9)',
    accentColor: '#f5cfa0',
    dividerColor: 'rgba(245, 207, 160, 0.55)',
    artwork: 'desert-dunes',
  },
  {
    id: 'starry-fajr',
    name: 'Starry Fajr',
    subtitle: 'Midnight sky + twinkling stars & mosque',
    previewGradient: 'linear-gradient(160deg, #0d1629 0%, #162642 58%, #223b5c 100%)',
    bgStops: ['#0d1629', '#162744', '#233f62'],
    textPrimary: '#f8fafc',
    textSecondary: 'rgba(236, 244, 255, 0.88)',
    accentColor: '#d9c28a',
    dividerColor: 'rgba(217, 194, 138, 0.5)',
    artwork: 'mosque-stars',
  },
  {
    id: 'warm-parchment',
    name: 'Mushaf Parchment',
    subtitle: 'Serene cream paper + emerald ink',
    previewGradient: 'linear-gradient(160deg, #fcf9f0 0%, #f5eedd 55%, #ece2cb 100%)',
    bgStops: ['#fdfaf2', '#f6efe0', '#ebe0c9'],
    textPrimary: '#163536',
    textSecondary: 'rgba(28, 62, 63, 0.85)',
    accentColor: '#a67628',
    dividerColor: 'rgba(166, 118, 40, 0.45)',
    artwork: 'parchment-ornament',
  },
  {
    id: 'custom-image',
    name: 'Custom Art',
    subtitle: 'Upload your own background photo',
    previewGradient: 'linear-gradient(135deg, #334155 0%, #1e293b 100%)',
    bgStops: ['#1e293b', '#172030', '#0f172a'],
    textPrimary: '#ffffff',
    textSecondary: 'rgba(248, 250, 252, 0.9)',
    accentColor: '#f3d59b',
    dividerColor: 'rgba(255, 255, 255, 0.55)',
    artwork: 'custom',
  },
];

export interface ViralPassagePreset {
  id: string;
  label: string;
  subtitle: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  recommendedTheme: ReelThemeId;
}

export const VIRAL_PASSAGE_PRESETS: ViralPassagePreset[] = [
  {
    id: 'sound-heart',
    label: 'A Sound Heart',
    subtitle: "Ash-Shu'ara 26:88–93",
    surahNumber: 26,
    startAyah: 88,
    endAyah: 93,
    recommendedTheme: 'rainy-midnight',
  },
  {
    id: 'with-hardship-ease',
    label: 'With Hardship Comes Ease',
    subtitle: 'Ash-Sharh 94:1–8',
    surahNumber: 94,
    startAyah: 1,
    endAyah: 8,
    recommendedTheme: 'emerald-sanctuary',
  },
  {
    id: 'ad-duha',
    label: 'Your Lord Has Not Forsaken You',
    subtitle: 'Ad-Duha 93:1–8',
    surahNumber: 93,
    startAyah: 1,
    endAyah: 8,
    recommendedTheme: 'desert-twilight',
  },
  {
    id: 'ayatul-kursi',
    label: 'Ayatul Kursi',
    subtitle: 'Al-Baqarah 2:255',
    surahNumber: 2,
    startAyah: 255,
    endAyah: 255,
    recommendedTheme: 'starry-fajr',
  },
  {
    id: 'no-soul-burdened',
    label: 'Mercy & Ease',
    subtitle: 'Al-Baqarah 2:286',
    surahNumber: 2,
    startAyah: 286,
    endAyah: 286,
    recommendedTheme: 'warm-parchment',
  },
  {
    id: 'al-ikhlas',
    label: 'Surah Al-Ikhlas',
    subtitle: 'Al-Ikhlas 112:1–4',
    surahNumber: 112,
    startAyah: 1,
    endAyah: 4,
    recommendedTheme: 'emerald-sanctuary',
  },
];

export function getReelDimensions(aspect: ReelAspectRatio): {
  width: number;
  height: number;
} {
  switch (aspect) {
    case '1:1':
      return { width: 720, height: 720 };
    case '16:9':
      return { width: 1280, height: 720 };
    case '9:16':
    default:
      return { width: 720, height: 1280 };
  }
}

export function getReelTheme(id: ReelThemeId): ReelTheme {
  return REEL_THEMES.find((t) => t.id === id) ?? REEL_THEMES[0];
}
