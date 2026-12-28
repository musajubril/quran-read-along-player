export interface VideoTrack {
  /** Exact file name, e.g. "002_Al-Baqarah.mp4" */
  fileName: string;
  /** Cleaned display title, e.g. "Al-Baqarah" */
  displayName: string;
  /** Optional numeric prefix parsed from filename, e.g. 2 */
  surahNumber: number | null;
  /** Zero-padded label if present, e.g. "002" */
  numberLabel: string | null;
  /** File size in bytes if known */
  size?: number;
  /** Source file handle (File System Access API) */
  handle?: FileSystemFileHandle;
  /** Fallback File object (webkitdirectory input) */
  file?: File;
}

export interface ReadingProgress {
  reciterId: string;
  fileName: string;
  timestamp: number;
  duration: number;
  playbackRate: number;
  completedFiles: string[];
  updatedAt: number;
}

export interface FileProgressEntry {
  timestamp: number;
  duration: number;
  updatedAt: number;
}

export type FileProgressMap = Record<string, FileProgressEntry>;

export type LibraryStatus =
  | 'checking'
  | 'unconnected'
  | 'needs-permission'
  | 'ready'
  | 'empty'
  | 'error';

export type PlaybackSpeed = 0.75 | 0.85 | 1 | 1.25;

export interface ABLoopState {
  a: number | null;
  b: number | null;
  active: boolean;
}
