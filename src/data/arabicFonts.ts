export type ArabicFontId =
  | 'amiri-quran'
  | 'scheherazade'
  | 'noto-naskh'
  | 'lateef'
  | 'aref-ruqaa';

export interface ArabicFontOption {
  id: ArabicFontId;
  label: string;
  arabicSample: string;
  description: string;
  cssFamily: string;
  canvasFamily: string;
}

export const ARABIC_FONT_OPTIONS: ArabicFontOption[] = [
  {
    id: 'amiri-quran',
    label: 'Amiri Quran',
    arabicSample: 'بِسْمِ ٱللَّهِ',
    description: 'Classic Madinah Mushaf Naskh',
    cssFamily: "'Amiri Quran', 'Amiri', 'Traditional Arabic', serif",
    canvasFamily: '"Amiri Quran", "Amiri", "Traditional Arabic", Georgia, serif',
  },
  {
    id: 'scheherazade',
    label: 'Scheherazade New',
    arabicSample: 'بِسْمِ ٱللَّهِ',
    description: 'Wide, clear Mushaf Naskh for study',
    cssFamily: "'Scheherazade New', 'Traditional Arabic', serif",
    canvasFamily: '"Scheherazade New", "Traditional Arabic", Georgia, serif',
  },
  {
    id: 'noto-naskh',
    label: 'Noto Naskh Arabic',
    arabicSample: 'بِسْمِ ٱللَّهِ',
    description: 'Clean modern Naskh',
    cssFamily: "'Noto Naskh Arabic', 'Segoe UI', serif",
    canvasFamily: '"Noto Naskh Arabic", "Segoe UI", serif',
  },
  {
    id: 'lateef',
    label: 'Lateef',
    arabicSample: 'بِسْمِ ٱللَّهِ',
    description: 'Soft Indo-Pak / flowing Naskh',
    cssFamily: "'Lateef', 'Traditional Arabic', serif",
    canvasFamily: '"Lateef", "Traditional Arabic", serif',
  },
  {
    id: 'aref-ruqaa',
    label: 'Aref Ruqaa',
    arabicSample: 'بِسْمِ ٱللَّهِ',
    description: 'Artistic Ruqaa calligraphy',
    cssFamily: "'Aref Ruqaa', 'Amiri', serif",
    canvasFamily: '"Aref Ruqaa", "Amiri", serif',
  },
];

export const DEFAULT_ARABIC_FONT_ID: ArabicFontId = 'amiri-quran';

export function getArabicFont(id?: string): ArabicFontOption {
  return (
    ARABIC_FONT_OPTIONS.find((f) => f.id === id) ?? ARABIC_FONT_OPTIONS[0]
  );
}
