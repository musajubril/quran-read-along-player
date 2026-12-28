/**
 * Natural filename comparison so "2_Al-Baqarah.mp4" always sorts before "10_Yunus.mp4".
 */
export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Parses a video filename such as "002_Al-Baqarah.mp4" or "01 - Al Fatihah.mp4"
 * into a clean display title and optional Surah number.
 */
export function parseSurahFilename(fileName: string): {
  displayName: string;
  surahNumber: number | null;
  numberLabel: string | null;
} {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '');

  // Match leading digits followed by underscore, dash, dot, or spaces
  const prefixMatch = withoutExt.match(/^(\d{1,3})[\s._-]+(.+)$/);
  if (prefixMatch) {
    const rawNum = prefixMatch[1];
    const parsedNum = parseInt(rawNum, 10);
    const cleanedTitle = prefixMatch[2]
      .replace(/[_]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();

    return {
      displayName: cleanedTitle || withoutExt,
      surahNumber: Number.isNaN(parsedNum) ? null : parsedNum,
      numberLabel: rawNum.padStart(3, '0'),
    };
  }

  const cleaned = withoutExt.replace(/[_]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return {
    displayName: cleaned || fileName,
    surahNumber: null,
    numberLabel: null,
  };
}

/**
 * Formats seconds into MM:SS or H:MM:SS for long Surahs like Al-Baqarah.
 */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Formats remaining time as a concise human-readable string.
 */
export function formatRemaining(currentTime: number, duration: number): string {
  if (!Number.isFinite(duration) || duration <= 0) return '';
  const remaining = Math.max(0, Math.floor(duration - currentTime));
  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m left`;
  }
  if (minutes > 0) {
    return `${minutes}m left`;
  }
  return `${remaining}s left`;
}

/**
 * Calculates clamped percentage [0, 100].
 */
export function getProgressPercent(timestamp: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.min(100, Math.max(0, (timestamp / duration) * 100));
}

/**
 * Formats a relative "last read" timestamp (e.g., "Just now", "2h ago", "Yesterday").
 */
export function formatRelativeDate(epochMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - epochMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return new Date(epochMs).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}
