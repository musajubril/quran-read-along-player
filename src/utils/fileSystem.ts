import type { VideoTrack } from '../types';
import { naturalCompare, parseSurahFilename } from './format';

const VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.m4v',
  '.webm',
  '.mov',
  '.mkv',
  '.ogv',
]);

export function isSupportedVideoFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx === -1) return false;
  return VIDEO_EXTENSIONS.has(lower.slice(dotIdx));
}

export function supportsFileSystemAccess(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export async function queryDirectoryPermission(
  handle: FileSystemDirectoryHandle
): Promise<PermissionState> {
  if (!handle.queryPermission) return 'granted';
  try {
    return await handle.queryPermission({ mode: 'read' });
  } catch {
    return 'prompt';
  }
}

export async function requestDirectoryPermission(
  handle: FileSystemDirectoryHandle
): Promise<PermissionState> {
  if (!handle.requestPermission) return 'granted';
  return await handle.requestPermission({ mode: 'read' });
}

/**
 * Scans a FileSystemDirectoryHandle for supported video files and returns
 * a naturally sorted list of VideoTrack items.
 */
export async function scanDirectoryForVideos(
  dirHandle: FileSystemDirectoryHandle
): Promise<VideoTrack[]> {
  const tracks: VideoTrack[] = [];

  for await (const entry of dirHandle.values()) {
    if (entry.kind !== 'file') continue;
    if (!isSupportedVideoFile(entry.name)) continue;

    const fileHandle = entry as FileSystemFileHandle;
    const { displayName, surahNumber, numberLabel } = parseSurahFilename(entry.name);

    tracks.push({
      fileName: entry.name,
      displayName,
      surahNumber,
      numberLabel,
      handle: fileHandle,
    });
  }

  tracks.sort((a, b) => naturalCompare(a.fileName, b.fileName));
  return tracks;
}

/**
 * Converts a FileList (from <input type="file" webkitdirectory>) into
 * naturally sorted VideoTrack items for browsers without showDirectoryPicker.
 */
export function scanFileListForVideos(fileList: FileList): {
  folderName: string;
  tracks: VideoTrack[];
} {
  const tracks: VideoTrack[] = [];
  let folderName = 'Selected Folder';

  for (let i = 0; i < fileList.length; i++) {
    const file = fileList[i];
    if (!isSupportedVideoFile(file.name)) continue;

    // Extract top-level folder name from webkitRelativePath if available
    const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
    if (relPath && relPath.includes('/')) {
      const parts = relPath.split('/');
      folderName = parts[0];
      // Keep top-level files only (matching FileSystemDirectoryHandle behavior)
      if (parts.length > 2) continue;
    }

    const { displayName, surahNumber, numberLabel } = parseSurahFilename(file.name);
    tracks.push({
      fileName: file.name,
      displayName,
      surahNumber,
      numberLabel,
      size: file.size,
      file,
    });
  }

  tracks.sort((a, b) => naturalCompare(a.fileName, b.fileName));
  return { folderName, tracks };
}

/**
 * Resolves a VideoTrack to a File and creates a temporary Object URL.
 * Caller MUST call URL.revokeObjectURL() when switching videos or unmounting.
 */
export async function createTrackObjectUrl(track: VideoTrack): Promise<{
  url: string;
  size: number;
}> {
  let file: File;
  if (track.handle) {
    file = await track.handle.getFile();
  } else if (track.file) {
    file = track.file;
  } else {
    throw new Error(`Unable to read video file "${track.fileName}".`);
  }

  const url = URL.createObjectURL(file);
  return { url, size: file.size };
}
