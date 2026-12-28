import React, { useCallback, useMemo, useState } from 'react';
import { ContinueReadingHero } from './components/ContinueReadingHero';
import { FolderConnectCard } from './components/FolderConnectCard';
import { Header } from './components/Header';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { PlaylistDrawer } from './components/PlaylistDrawer';
import { ReadAlongPlayer } from './components/ReadAlongPlayer';
import { SurahLibraryGrid } from './components/SurahLibraryGrid';
import { useMediaLibrary } from './hooks/useMediaLibrary';
import { usePwaInstall } from './hooks/usePwaInstall';
import {
  clearReadingProgress,
  getResumeTimestamp,
  loadFileProgressMap,
  loadReadingProgress,
  saveFileProgressEntry,
  saveReadingProgress,
} from './storage/progressStore';
import type {
  FileProgressMap,
  PlaybackSpeed,
  ReadingProgress,
  VideoTrack,
} from './types';

export const App: React.FC = () => {
  const library = useMediaLibrary();
  const pwa = usePwaInstall();

  const [progress, setProgress] = useState<ReadingProgress | null>(() =>
    loadReadingProgress()
  );
  const [fileProgressMap, setFileProgressMap] = useState<FileProgressMap>(() =>
    loadFileProgressMap()
  );

  // Active player state
  const [activeTrackFileName, setActiveTrackFileName] = useState<string | null>(null);
  const [sessionInitialTime, setSessionInitialTime] = useState<number>(0);
  const [playbackSessionId, setPlaybackSessionId] = useState<number>(0);
  const [autoPlayOnLoad, setAutoPlayOnLoad] = useState<boolean>(true);
  const [isResuming, setIsResuming] = useState<boolean>(false);

  // UI overlays
  const [playlistOpen, setPlaylistOpen] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  const activeTrackIndex = useMemo(() => {
    if (!activeTrackFileName) return -1;
    return library.tracks.findIndex((t) => t.fileName === activeTrackFileName);
  }, [activeTrackFileName, library.tracks]);

  const activeTrack: VideoTrack | null =
    activeTrackIndex >= 0 ? library.tracks[activeTrackIndex] : null;

  const completedFiles = progress?.completedFiles ?? [];
  const currentPlaybackRate: PlaybackSpeed =
    (progress?.playbackRate as PlaybackSpeed | undefined) ?? 1;

  const showNotice = useCallback((message: string) => {
    setBannerNotice(message);
    window.setTimeout(() => {
      setBannerNotice((prev) => (prev === message ? null : prev));
    }, 4000);
  }, []);

  /**
   * Starts playing a specific track (from saved progress with -3s rewind buffer,
   * or from 00:00 if new/completed).
   */
  const launchTrack = useCallback(
    (track: VideoTrack, seekTimestamp: number, shouldAutoPlay = true) => {
      setBannerNotice(null);
      setActiveTrackFileName(track.fileName);
      setSessionInitialTime(seekTimestamp);
      setAutoPlayOnLoad(shouldAutoPlay);
      setPlaybackSessionId((id) => id + 1);
    },
    []
  );

  /**
   * One-Tap "Continue Reading" handler:
   * Ties dirHandle.requestPermission({ mode: 'read' }) and video playback
   * to the exact same user click gesture to satisfy browser security & autoplay rules.
   */
  const handleContinueReading = useCallback(async () => {
    if (!progress) return;
    setIsResuming(true);
    setBannerNotice(null);

    try {
      let availableTracks = library.tracks;

      if (library.status === 'needs-permission') {
        const grantedTracks = await library.grantSavedPermission();
        if (!grantedTracks) {
          setIsResuming(false);
          return;
        }
        availableTracks = grantedTracks;
      } else if (library.status === 'unconnected' || library.status === 'empty') {
        const pickedTracks = await library.pickFolder();
        if (!pickedTracks) {
          setIsResuming(false);
          return;
        }
        availableTracks = pickedTracks;
      }

      const target = availableTracks.find((t) => t.fileName === progress.fileName);
      if (target) {
        const resumeAt = getResumeTimestamp(progress.timestamp);
        launchTrack(target, resumeAt, true);
      } else if (availableTracks.length > 0) {
        showNotice(
          `Saved file "${progress.fileName}" wasn't found in this folder. Choose any Surah below.`
        );
      }
    } finally {
      setIsResuming(false);
    }
  }, [progress, library, launchTrack, showNotice]);

  /**
   * Selects a Surah from the grid or drawer.
   * If the student has partial progress on that Surah (and hasn't completed it),
   * resumes with the natural 3-second rewind buffer; otherwise starts at 00:00.
   */
  const handleSelectTrack = useCallback(
    (track: VideoTrack) => {
      const isDone = completedFiles.includes(track.fileName);
      const savedEntry = fileProgressMap[track.fileName];
      const resumeAt =
        !isDone && savedEntry && savedEntry.timestamp > 0
          ? getResumeTimestamp(savedEntry.timestamp)
          : 0;

      // Immediately update active bookmark so Continue Reading reflects latest pick
      const nextProgress: ReadingProgress = {
        reciterId: progress?.reciterId ?? 'default',
        fileName: track.fileName,
        timestamp: resumeAt,
        duration: savedEntry?.duration ?? 0,
        playbackRate: currentPlaybackRate,
        completedFiles,
        updatedAt: Date.now(),
      };
      saveReadingProgress(nextProgress);
      setProgress(nextProgress);

      launchTrack(track, resumeAt, true);
    },
    [completedFiles, fileProgressMap, progress?.reciterId, currentPlaybackRate, launchTrack]
  );

  /**
   * Background Auto-Save callback invoked on pause, throttled 5s timeupdate,
   * visibilitychange, and pagehide.
   */
  const handleSaveProgress = useCallback(
    (fileName: string, timestamp: number, duration: number) => {
      const updatedMap = saveFileProgressEntry(fileName, timestamp, duration);
      setFileProgressMap(updatedMap);

      setProgress((prev) => {
        const next: ReadingProgress = {
          reciterId: prev?.reciterId ?? 'default',
          fileName,
          timestamp: Number(timestamp.toFixed(2)),
          duration: Number(duration.toFixed(2)),
          playbackRate: prev?.playbackRate ?? 1.0,
          completedFiles: prev?.completedFiles ?? [],
          updatedAt: Date.now(),
        };
        saveReadingProgress(next);
        return next;
      });
    },
    []
  );

  const handlePlaybackRateChange = useCallback((rate: PlaybackSpeed) => {
    setProgress((prev) => {
      if (!prev) return prev;
      const next: ReadingProgress = {
        ...prev,
        playbackRate: rate,
        updatedAt: Date.now(),
      };
      saveReadingProgress(next);
      return next;
    });
  }, []);

  /**
   * End-of-Video Rollover (>= 98%):
   * Marks current Surah completed and advances the saved bookmark to 00:00 of the next Surah.
   */
  const handleReachCompletion = useCallback(
    (track: VideoTrack, duration: number) => {
      const updatedMap = saveFileProgressEntry(track.fileName, duration, duration);
      setFileProgressMap(updatedMap);

      const idx = library.tracks.findIndex((t) => t.fileName === track.fileName);
      const nextTrack = idx >= 0 && idx + 1 < library.tracks.length ? library.tracks[idx + 1] : null;

      setProgress((prev) => {
        const existingCompleted = prev?.completedFiles ?? [];
        const mergedCompleted = existingCompleted.includes(track.fileName)
          ? existingCompleted
          : [...existingCompleted, track.fileName];

        const next: ReadingProgress = {
          reciterId: prev?.reciterId ?? 'default',
          fileName: nextTrack ? nextTrack.fileName : track.fileName,
          timestamp: nextTrack ? 0 : duration,
          duration: nextTrack ? 0 : duration,
          playbackRate: prev?.playbackRate ?? 1.0,
          completedFiles: mergedCompleted,
          updatedAt: Date.now(),
        };
        saveReadingProgress(next);
        return next;
      });
    },
    [library.tracks]
  );

  /**
   * When playback reaches the actual end of the video, auto-advance to the next Surah at 00:00.
   */
  const handleTrackEnded = useCallback(
    (track: VideoTrack, duration: number) => {
      handleReachCompletion(track, duration);

      const idx = library.tracks.findIndex((t) => t.fileName === track.fileName);
      const nextTrack = idx >= 0 && idx + 1 < library.tracks.length ? library.tracks[idx + 1] : null;

      if (nextTrack) {
        showNotice(`Completed ${track.displayName}. Auto-advancing to ${nextTrack.displayName}.`);
        launchTrack(nextTrack, 0, true);
      } else {
        showNotice(`MashaAllah! You completed ${track.displayName} — the last Surah in this folder.`);
      }
    },
    [handleReachCompletion, library.tracks, launchTrack, showNotice]
  );

  const handleToggleCompleted = useCallback((fileName: string) => {
    setProgress((prev) => {
      const existing = prev?.completedFiles ?? [];
      const isCurrentlyDone = existing.includes(fileName);
      const nextCompleted = isCurrentlyDone
        ? existing.filter((f) => f !== fileName)
        : [...existing, fileName];

      const next: ReadingProgress = {
        reciterId: prev?.reciterId ?? 'default',
        fileName: prev?.fileName ?? fileName,
        timestamp: prev?.timestamp ?? 0,
        duration: prev?.duration ?? 0,
        playbackRate: prev?.playbackRate ?? 1.0,
        completedFiles: nextCompleted,
        updatedAt: Date.now(),
      };
      saveReadingProgress(next);
      return next;
    });
  }, []);

  const handleResetProgress = useCallback(() => {
    const confirmed = window.confirm(
      'Reset your saved reading bookmark and completed Surah checkmarks on this device?'
    );
    if (!confirmed) return;
    clearReadingProgress();
    setProgress(null);
    setFileProgressMap({});
    showNotice('Reading progress has been reset.');
  }, [showNotice]);

  const handleChangeFolder = useCallback(async () => {
    const tracks = await library.pickFolder();
    if (tracks) {
      setActiveTrackFileName(null);
      setPlaylistOpen(false);
    }
  }, [library]);

  const completedInLibraryCount = useMemo(() => {
    const set = new Set(completedFiles);
    return library.tracks.filter((t) => set.has(t.fileName)).length;
  }, [completedFiles, library.tracks]);

  return (
    <div className="app-shell">
      <Header
        folderName={library.folderName}
        trackCount={library.tracks.length}
        completedCount={completedInLibraryCount}
        canInstallPwa={pwa.canInstall}
        onInstallPwa={() => void pwa.promptInstall()}
        onChangeFolder={() => void handleChangeFolder()}
        onTogglePlaylist={() => setPlaylistOpen(true)}
        onToggleShortcuts={() => setShortcutsOpen(true)}
        onGoHome={() => setActiveTrackFileName(null)}
      />

      <main className="app-main">
        {bannerNotice && (
          <div className="banner-notice" role="status" aria-live="polite">
            {bannerNotice}
          </div>
        )}

        {activeTrack ? (
          <ReadAlongPlayer
            track={activeTrack}
            trackIndex={activeTrackIndex}
            totalTracks={library.tracks.length}
            initialTimestamp={sessionInitialTime}
            playbackSessionId={playbackSessionId}
            autoPlayOnLoad={autoPlayOnLoad}
            playbackRate={currentPlaybackRate}
            isCompleted={completedFiles.includes(activeTrack.fileName)}
            hasPrev={activeTrackIndex > 0}
            hasNext={activeTrackIndex < library.tracks.length - 1}
            onPlaybackRateChange={handlePlaybackRateChange}
            onSaveProgress={handleSaveProgress}
            onReachCompletion={handleReachCompletion}
            onTrackEnded={handleTrackEnded}
            onSelectPrev={() => {
              if (activeTrackIndex > 0) {
                handleSelectTrack(library.tracks[activeTrackIndex - 1]);
              }
            }}
            onSelectNext={() => {
              if (activeTrackIndex < library.tracks.length - 1) {
                handleSelectTrack(library.tracks[activeTrackIndex + 1]);
              }
            }}
            onTogglePlaylist={() => setPlaylistOpen(true)}
            onToggleShortcutsModal={() => setShortcutsOpen(true)}
            onBackHome={() => setActiveTrackFileName(null)}
          />
        ) : (
          <div className="home-stack">
            {/* 3B: Continue Reading Hero Card (always prominent whenever a bookmark exists) */}
            {progress && (
              <ContinueReadingHero
                progress={progress}
                libraryStatus={library.status}
                folderName={library.folderName}
                isBusy={isResuming}
                onContinue={() => void handleContinueReading()}
              />
            )}

            {/* Folder Connection / Permission Gate OR 3A: Surah Playlist Grid */}
            {library.status === 'checking' ? (
              <div className="checking-card">
                <div className="spinner" />
                <span>Checking your local video library...</span>
              </div>
            ) : library.status === 'ready' ? (
              <SurahLibraryGrid
                tracks={library.tracks}
                folderName={library.folderName}
                bookmarkedFileName={progress?.fileName ?? null}
                completedFiles={completedFiles}
                fileProgressMap={fileProgressMap}
                onSelectTrack={handleSelectTrack}
                onToggleCompleted={handleToggleCompleted}
                onRefreshLibrary={() => void library.refreshLibrary()}
                onResetProgress={handleResetProgress}
              />
            ) : (
              <FolderConnectCard
                status={library.status}
                folderName={library.folderName}
                errorMessage={library.errorMessage}
                supportsPicker={library.supportsPicker}
                hasBookmark={Boolean(progress)}
                onPickFolder={() => void library.pickFolder()}
                onGrantPermission={() => void library.grantSavedPermission()}
                onFallbackFilesSelected={(files) => library.loadFallbackFiles(files)}
              />
            )}
          </div>
        )}
      </main>

      <footer className="app-footer">
        <span>Local Quran Read-Along Player · 100% Offline · Auto-Save Active</span>
      </footer>

      <PlaylistDrawer
        open={playlistOpen}
        tracks={library.tracks}
        activeFileName={activeTrackFileName}
        bookmarkedFileName={progress?.fileName ?? null}
        completedFiles={completedFiles}
        fileProgressMap={fileProgressMap}
        folderName={library.folderName}
        onClose={() => setPlaylistOpen(false)}
        onSelectTrack={handleSelectTrack}
        onToggleCompleted={handleToggleCompleted}
        onRefreshLibrary={() => void library.refreshLibrary()}
        onChangeFolder={() => void handleChangeFolder()}
      />

      <KeyboardShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
};

export default App;
