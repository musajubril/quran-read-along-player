import type { FileProgressMap, PlaybackSpeed, ReadingProgress } from '../types';

const PROGRESS_STORAGE_KEY = 'quran_read_along_progress_v1';
const FILE_PROGRESS_MAP_KEY = 'quran_read_along_file_progress_v1';

export const RESUME_REWIND_SECONDS = 3;
export const COMPLETION_THRESHOLD = 0.98;
export const ALLOWED_SPEEDS: readonly PlaybackSpeed[] = [0.75, 0.85, 1, 1.25] as const;

export function getResumeTimestamp(savedTimestamp: number): number {
  if (!Number.isFinite(savedTimestamp) || savedTimestamp <= 0) return 0;
  return Math.max(0, savedTimestamp - RESUME_REWIND_SECONDS);
}

export function loadReadingProgress(): ReadingProgress | null {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ReadingProgress>;
    if (!parsed || typeof parsed.fileName !== 'string' || !parsed.fileName) {
      return null;
    }

    return {
      reciterId: typeof parsed.reciterId === 'string' ? parsed.reciterId : 'default',
      fileName: parsed.fileName,
      timestamp: typeof parsed.timestamp === 'number' && Number.isFinite(parsed.timestamp)
        ? Math.max(0, parsed.timestamp)
        : 0,
      duration: typeof parsed.duration === 'number' && Number.isFinite(parsed.duration)
        ? Math.max(0, parsed.duration)
        : 0,
      playbackRate:
        typeof parsed.playbackRate === 'number' &&
        ALLOWED_SPEEDS.includes(parsed.playbackRate as PlaybackSpeed)
          ? parsed.playbackRate
          : 1.0,
      completedFiles: Array.isArray(parsed.completedFiles)
        ? parsed.completedFiles.filter((f): f is string => typeof f === 'string')
        : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveReadingProgress(progress: ReadingProgress): void {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Handle private-mode or quota errors gracefully
  }
}

export function clearReadingProgress(): void {
  try {
    localStorage.removeItem(PROGRESS_STORAGE_KEY);
    localStorage.removeItem(FILE_PROGRESS_MAP_KEY);
  } catch {
    // Ignore
  }
}

export function loadFileProgressMap(): FileProgressMap {
  try {
    const raw = localStorage.getItem(FILE_PROGRESS_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as FileProgressMap;
  } catch {
    return {};
  }
}

export function saveFileProgressEntry(
  fileName: string,
  timestamp: number,
  duration: number
): FileProgressMap {
  const map = loadFileProgressMap();
  map[fileName] = {
    timestamp: Math.max(0, timestamp),
    duration: Math.max(0, duration),
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(FILE_PROGRESS_MAP_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
  return map;
}
