import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearDirectoryHandle,
  loadDirectoryHandle,
  saveDirectoryHandle,
} from '../storage/handleDb';
import type { LibraryStatus, VideoTrack } from '../types';
import {
  queryDirectoryPermission,
  requestDirectoryPermission,
  scanDirectoryForVideos,
  scanFileListForVideos,
  supportsFileSystemAccess,
} from '../utils/fileSystem';

export interface MediaLibraryState {
  status: LibraryStatus;
  folderName: string | null;
  tracks: VideoTrack[];
  errorMessage: string | null;
  hasSavedHandle: boolean;
  supportsPicker: boolean;
  pickFolder: () => Promise<VideoTrack[] | null>;
  grantSavedPermission: () => Promise<VideoTrack[] | null>;
  loadFallbackFiles: (fileList: FileList) => VideoTrack[];
  refreshLibrary: () => Promise<VideoTrack[] | null>;
  disconnectFolder: () => Promise<void>;
}

export function useMediaLibrary(): MediaLibraryState {
  const [status, setStatus] = useState<LibraryStatus>('checking');
  const [folderName, setFolderName] = useState<string | null>(null);
  const [tracks, setTracks] = useState<VideoTrack[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasSavedHandle, setHasSavedHandle] = useState(false);

  const dirHandleRef = useRef<FileSystemDirectoryHandle | null>(null);
  const supportsPicker = supportsFileSystemAccess();

  // Check IndexedDB on mount for a previously connected folder handle
  useEffect(() => {
    let active = true;

    async function hydrateSavedHandle() {
      if (!supportsPicker) {
        if (active) setStatus('unconnected');
        return;
      }

      const saved = await loadDirectoryHandle();
      if (!active) return;

      if (!saved) {
        setStatus('unconnected');
        return;
      }

      dirHandleRef.current = saved;
      setHasSavedHandle(true);
      setFolderName(saved.name);

      const permission = await queryDirectoryPermission(saved);
      if (!active) return;

      if (permission === 'granted') {
        try {
          const found = await scanDirectoryForVideos(saved);
          if (!active) return;
          setTracks(found);
          setStatus(found.length > 0 ? 'ready' : 'empty');
        } catch {
          if (!active) return;
          setStatus('needs-permission');
        }
      } else {
        // Keep handle ready for one-click permission grant inside Continue Reading
        setStatus('needs-permission');
      }
    }

    void hydrateSavedHandle();
    return () => {
      active = false;
    };
  }, [supportsPicker]);

  const pickFolder = useCallback(async (): Promise<VideoTrack[] | null> => {
    setErrorMessage(null);
    if (!window.showDirectoryPicker) {
      setErrorMessage(
        'Your browser does not support direct folder access. Use the standard folder chooser instead.'
      );
      return null;
    }

    try {
      const handle = await window.showDirectoryPicker({
        id: 'quran-videos-library',
        mode: 'read',
      });

      dirHandleRef.current = handle;
      setHasSavedHandle(true);
      setFolderName(handle.name);
      await saveDirectoryHandle(handle);

      const found = await scanDirectoryForVideos(handle);
      setTracks(found);
      setStatus(found.length > 0 ? 'ready' : 'empty');
      return found;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // User closed picker dialog
        return null;
      }
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to open the selected folder.'
      );
      setStatus('error');
      return null;
    }
  }, []);

  /**
   * Requests read permission for the saved FileSystemDirectoryHandle.
   * Must be called inside a user gesture (e.g., Continue Reading button click).
   */
  const grantSavedPermission = useCallback(async (): Promise<VideoTrack[] | null> => {
    setErrorMessage(null);
    const handle = dirHandleRef.current;
    if (!handle) {
      return await pickFolder();
    }

    try {
      const permission = await requestDirectoryPermission(handle);
      if (permission !== 'granted') {
        setErrorMessage('Folder access permission was not granted.');
        return null;
      }

      const found = await scanDirectoryForVideos(handle);
      setTracks(found);
      setStatus(found.length > 0 ? 'ready' : 'empty');
      return found;
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not access the saved folder. Please choose the folder again.'
      );
      setStatus('needs-permission');
      return null;
    }
  }, [pickFolder]);

  const loadFallbackFiles = useCallback((fileList: FileList): VideoTrack[] => {
    setErrorMessage(null);
    const { folderName: name, tracks: found } = scanFileListForVideos(fileList);
    dirHandleRef.current = null;
    setHasSavedHandle(false);
    setFolderName(name);
    setTracks(found);
    setStatus(found.length > 0 ? 'ready' : 'empty');
    return found;
  }, []);

  const refreshLibrary = useCallback(async (): Promise<VideoTrack[] | null> => {
    const handle = dirHandleRef.current;
    if (!handle) return null;
    try {
      const found = await scanDirectoryForVideos(handle);
      setTracks(found);
      setStatus(found.length > 0 ? 'ready' : 'empty');
      return found;
    } catch {
      setStatus('needs-permission');
      return null;
    }
  }, []);

  const disconnectFolder = useCallback(async () => {
    dirHandleRef.current = null;
    setHasSavedHandle(false);
    setFolderName(null);
    setTracks([]);
    setErrorMessage(null);
    setStatus('unconnected');
    await clearDirectoryHandle();
  }, []);

  return {
    status,
    folderName,
    tracks,
    errorMessage,
    hasSavedHandle,
    supportsPicker,
    pickFolder,
    grantSavedPermission,
    loadFallbackFiles,
    refreshLibrary,
    disconnectFolder,
  };
}
