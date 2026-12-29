import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ContinueReadingHero } from './components/ContinueReadingHero';
import { DashboardView } from './components/DashboardView';
import { FolderConnectCard } from './components/FolderConnectCard';
import { Header } from './components/Header';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { NightSunnahReader } from './components/NightSunnahReader';
import { PlaylistDrawer } from './components/PlaylistDrawer';
import { QuranContinueHero } from './components/QuranContinueHero';
import { QuranReadAlongPlayer } from './components/QuranReadAlongPlayer';
import { QuranSurahBrowser } from './components/QuranSurahBrowser';
import { QuranSurahDrawer } from './components/QuranSurahDrawer';
import { ReadAlongPlayer } from './components/ReadAlongPlayer';
import { ReelStudio } from './components/ReelStudio';
import { SurahLibraryGrid } from './components/SurahLibraryGrid';
import { type NightSunnahId } from './data/nightSunnah';
import { useMediaLibrary } from './hooks/useMediaLibrary';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useTheme } from './hooks/useTheme';
import { DEFAULT_RECITER_ID, fetchSurahList } from './services/quranApi';
import {
  computeDashboardMetrics,
  creditReadingActivity,
  loadDashboardState,
  toggleNightSunnahItem,
  updateDashboardProfile,
  type DashboardProfile,
  type DashboardState,
} from './storage/dashboardStore';
import {
  clearReadingProgress,
  getResumeTimestamp,
  loadFileProgressMap,
  loadReadingProgress,
  saveFileProgressEntry,
  saveReadingProgress,
} from './storage/progressStore';
import {
  clearQuranProgress,
  loadQuranProgress,
  loadSavedAppMode,
  loadSurahProgressMap,
  saveAppMode,
  saveQuranProgress,
  saveSurahAyahProgress,
} from './storage/quranProgressStore';
import type {
  FileProgressMap,
  PlaybackSpeed,
  ReadingProgress,
  VideoTrack,
} from './types';
import type {
  AppMode,
  QuranReadingProgress,
  SurahProgressMap,
  SurahSummary,
} from './types/quran';

export const App: React.FC = () => {
  const library = useMediaLibrary();
  const pwa = usePwaInstall();
  const { theme, toggleTheme } = useTheme();

  // Mode switcher: Dashboard | Quran & Reciters | Local Videos
  const [mode, setMode] = useState<AppMode>(() => loadSavedAppMode() ?? 'dashboard');

  // --- Dashboard, Hasanat & Night Sunnah State ---
  const [dashboardState, setDashboardState] = useState<DashboardState>(() =>
    loadDashboardState()
  );
  const [activeNightSunnahId, setActiveNightSunnahId] = useState<NightSunnahId | null>(null);

  const dashboardMetrics = useMemo(
    () => computeDashboardMetrics(dashboardState),
    [dashboardState]
  );

  // --- Built-In Quran Mode State ---
  const [surahs, setSurahs] = useState<SurahSummary[]>([]);
  const [surahsLoading, setSurahsLoading] = useState<boolean>(true);
  const [surahsError, setSurahsError] = useState<string | null>(null);
  const [quranProgress, setQuranProgress] = useState<QuranReadingProgress | null>(() =>
    loadQuranProgress()
  );
  const [surahProgressMap, setSurahProgressMap] = useState<SurahProgressMap>(() =>
    loadSurahProgressMap()
  );
  const [selectedReciterId, setSelectedReciterId] = useState<string>(
    () => loadQuranProgress()?.reciterId ?? DEFAULT_RECITER_ID
  );
  const [quranPlaybackRate, setQuranPlaybackRate] = useState<PlaybackSpeed>(
    () => loadQuranProgress()?.playbackRate ?? 1
  );
  const [showTransliteration, setShowTransliteration] = useState<boolean>(
    () => loadQuranProgress()?.showTransliteration ?? true
  );
  const [showTranslation, setShowTranslation] = useState<boolean>(
    () => loadQuranProgress()?.showTranslation ?? true
  );
  const [arabicFontSize, setArabicFontSize] = useState<
    QuranReadingProgress['arabicFontSize']
  >(() => loadQuranProgress()?.arabicFontSize ?? 'md');
  const [activeSurahNumber, setActiveSurahNumber] = useState<number | null>(null);
  const [quranInitialAyah, setQuranInitialAyah] = useState<number>(1);
  const [quranAutoPlay, setQuranAutoPlay] = useState<boolean>(false);
  const [quranSessionId, setQuranSessionId] = useState<number>(0);

  // --- Local Videos Mode State ---
  const [progress, setProgress] = useState<ReadingProgress | null>(() =>
    loadReadingProgress()
  );
  const [fileProgressMap, setFileProgressMap] = useState<FileProgressMap>(() =>
    loadFileProgressMap()
  );
  const [activeTrackFileName, setActiveTrackFileName] = useState<string | null>(null);
  const [sessionInitialTime, setSessionInitialTime] = useState<number>(0);
  const [playbackSessionId, setPlaybackSessionId] = useState<number>(0);
  const [autoPlayOnLoad, setAutoPlayOnLoad] = useState<boolean>(true);
  const [isResuming, setIsResuming] = useState<boolean>(false);

  // Shared UI Overlays
  const [playlistOpen, setPlaylistOpen] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  const showNotice = useCallback((message: string) => {
    setBannerNotice(message);
    window.setTimeout(() => {
      setBannerNotice((prev) => (prev === message ? null : prev));
    }, 4000);
  }, []);

  // Load 114-Surah index (cached locally after first load)
  const loadSurahDirectory = useCallback(async () => {
    setSurahsLoading(true);
    setSurahsError(null);
    try {
      const list = await fetchSurahList();
      setSurahs(list);
    } catch (err) {
      setSurahsError(
        err instanceof Error
          ? err.message
          : 'Could not reach AlQuran.cloud. Connect to the internet once to cache the Surah list, or switch to Local Videos mode.'
      );
    } finally {
      setSurahsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSurahDirectory();
  }, [loadSurahDirectory]);

  const handleModeChange = useCallback((nextMode: AppMode) => {
    setMode(nextMode);
    saveAppMode(nextMode);
    setActiveNightSunnahId(null);
    setPlaylistOpen(false);
    setBannerNotice(null);
  }, []);

  // =========================================================================
  // Dashboard, Hasanat & Night Sunnah Handlers
  // =========================================================================

  const handleCreditAyahLetters = useCallback((letters: number) => {
    setDashboardState((prev) => creditReadingActivity(prev, letters, 1));
  }, []);

  const handleUpdateProfile = useCallback((patch: Partial<DashboardProfile>) => {
    setDashboardState((prev) => updateDashboardProfile(prev, patch));
  }, []);

  const handleToggleNightItem = useCallback((itemId: NightSunnahId) => {
    setDashboardState((prev) =>
      toggleNightSunnahItem(prev, itemId, { creditEstimatedHasanat: true })
    );
  }, []);

  const handleNightItemAudioProgress = useCallback(
    (itemId: NightSunnahId, incrementRepeat: boolean) => {
      setDashboardState((prev) =>
        toggleNightSunnahItem(prev, itemId, { incrementRepeat })
      );
    },
    []
  );

  const handleStartNightSunnah = useCallback((startItemId?: NightSunnahId) => {
    setMode('dashboard');
    saveAppMode('dashboard');
    setActiveNightSunnahId(startItemId ?? 'ayatul-kursi');
  }, []);

  // =========================================================================
  // Built-In Quran Read-Along Handlers
  // =========================================================================

  const quranCompletedSurahs = quranProgress?.completedSurahs ?? [];

  const updateQuranPrefs = useCallback(
    (patch: Partial<QuranReadingProgress>) => {
      setQuranProgress((prev) => {
        if (!prev) return prev;
        const next: QuranReadingProgress = {
          ...prev,
          ...patch,
          updatedAt: Date.now(),
        };
        saveQuranProgress(next);
        return next;
      });
    },
    []
  );

  const handleSelectReciter = useCallback(
    (reciterId: string) => {
      setSelectedReciterId(reciterId);
      updateQuranPrefs({ reciterId });
    },
    [updateQuranPrefs]
  );

  const handleQuranRateChange = useCallback(
    (rate: PlaybackSpeed) => {
      setQuranPlaybackRate(rate);
      updateQuranPrefs({ playbackRate: rate });
    },
    [updateQuranPrefs]
  );

  const handleToggleTransliteration = useCallback(() => {
    setShowTransliteration((prev) => {
      const next = !prev;
      updateQuranPrefs({ showTransliteration: next });
      return next;
    });
  }, [updateQuranPrefs]);

  const handleToggleTranslation = useCallback(() => {
    setShowTranslation((prev) => {
      const next = !prev;
      updateQuranPrefs({ showTranslation: next });
      return next;
    });
  }, [updateQuranPrefs]);

  const handleFontSizeChange = useCallback(
    (size: QuranReadingProgress['arabicFontSize']) => {
      setArabicFontSize(size);
      updateQuranPrefs({ arabicFontSize: size });
    },
    [updateQuranPrefs]
  );

  const openSurah = useCallback(
    (surahNumber: number, ayahNumber: number, autoPlay: boolean) => {
      setBannerNotice(null);
      setActiveNightSunnahId(null);
      setMode('quran');
      saveAppMode('quran');
      setActiveSurahNumber(surahNumber);
      setQuranInitialAyah(ayahNumber);
      setQuranAutoPlay(autoPlay);
      setQuranSessionId((id) => id + 1);
    },
    []
  );

  const handleSelectSurah = useCallback(
    (surah: SurahSummary) => {
      const isDone = quranCompletedSurahs.includes(surah.number);
      const saved = surahProgressMap[surah.number];
      const startAyah =
        !isDone && saved && saved.ayahNumberInSurah > 1 ? saved.ayahNumberInSurah : 1;
      openSurah(surah.number, startAyah, true);
    },
    [quranCompletedSurahs, surahProgressMap, openSurah]
  );

  const handleContinueQuran = useCallback(() => {
    if (!quranProgress) return;
    openSurah(quranProgress.surahNumber, quranProgress.ayahNumberInSurah, true);
  }, [quranProgress, openSurah]);

  const handleSaveQuranAyahProgress = useCallback(
    (
      surahNumber: number,
      surahEnglishName: string,
      surahArabicName: string,
      ayahNumberInSurah: number,
      totalAyahs: number
    ) => {
      const nextMap = saveSurahAyahProgress(surahNumber, ayahNumberInSurah, totalAyahs);
      setSurahProgressMap(nextMap);

      setQuranProgress((prev) => {
        const next: QuranReadingProgress = {
          reciterId: selectedReciterId,
          surahNumber,
          surahEnglishName,
          surahArabicName,
          ayahNumberInSurah,
          totalAyahs,
          playbackRate: quranPlaybackRate,
          showTransliteration,
          showTranslation,
          arabicFontSize,
          completedSurahs: prev?.completedSurahs ?? [],
          updatedAt: Date.now(),
        };
        saveQuranProgress(next);
        return next;
      });
    },
    [
      selectedReciterId,
      quranPlaybackRate,
      showTransliteration,
      showTranslation,
      arabicFontSize,
    ]
  );

  const handleSurahCompleted = useCallback(
    (surahNumber: number) => {
      const nextSurah = surahs.find((s) => s.number === surahNumber + 1);

      setQuranProgress((prev) => {
        const existing = prev?.completedSurahs ?? [];
        const merged = existing.includes(surahNumber)
          ? existing
          : [...existing, surahNumber];

        const next: QuranReadingProgress = {
          reciterId: selectedReciterId,
          surahNumber: nextSurah ? nextSurah.number : surahNumber,
          surahEnglishName: nextSurah
            ? nextSurah.englishName
            : prev?.surahEnglishName ?? `Surah ${surahNumber}`,
          surahArabicName: nextSurah ? nextSurah.name : prev?.surahArabicName ?? '',
          ayahNumberInSurah: nextSurah ? 1 : prev?.totalAyahs ?? 1,
          totalAyahs: nextSurah ? nextSurah.numberOfAyahs : prev?.totalAyahs ?? 1,
          playbackRate: quranPlaybackRate,
          showTransliteration,
          showTranslation,
          arabicFontSize,
          completedSurahs: merged,
          updatedAt: Date.now(),
        };
        saveQuranProgress(next);
        return next;
      });
    },
    [
      surahs,
      selectedReciterId,
      quranPlaybackRate,
      showTransliteration,
      showTranslation,
      arabicFontSize,
    ]
  );

  const handleToggleSurahCompleted = useCallback(
    (surahNumber: number) => {
      const target = surahs.find((s) => s.number === surahNumber);
      setQuranProgress((prev) => {
        const existing = prev?.completedSurahs ?? [];
        const isDone = existing.includes(surahNumber);
        const nextCompleted = isDone
          ? existing.filter((n) => n !== surahNumber)
          : [...existing, surahNumber];

        const next: QuranReadingProgress = {
          reciterId: prev?.reciterId ?? selectedReciterId,
          surahNumber: prev?.surahNumber ?? surahNumber,
          surahEnglishName:
            prev?.surahEnglishName ?? target?.englishName ?? `Surah ${surahNumber}`,
          surahArabicName: prev?.surahArabicName ?? target?.name ?? '',
          ayahNumberInSurah: prev?.ayahNumberInSurah ?? 1,
          totalAyahs: prev?.totalAyahs ?? target?.numberOfAyahs ?? 1,
          playbackRate: prev?.playbackRate ?? quranPlaybackRate,
          showTransliteration: prev?.showTransliteration ?? showTransliteration,
          showTranslation: prev?.showTranslation ?? showTranslation,
          arabicFontSize: prev?.arabicFontSize ?? arabicFontSize,
          completedSurahs: nextCompleted,
          updatedAt: Date.now(),
        };
        saveQuranProgress(next);
        return next;
      });
    },
    [
      surahs,
      selectedReciterId,
      quranPlaybackRate,
      showTransliteration,
      showTranslation,
      arabicFontSize,
    ]
  );

  const handleResetQuranProgress = useCallback(() => {
    const confirmed = window.confirm(
      'Reset your saved Quran reading bookmark and completed Surah checkmarks on this device?'
    );
    if (!confirmed) return;
    clearQuranProgress();
    setQuranProgress(null);
    setSurahProgressMap({});
    showNotice('Quran reading progress has been reset.');
  }, [showNotice]);

  // =========================================================================
  // Local Videos Mode Handlers
  // =========================================================================

  const activeTrackIndex = useMemo(() => {
    if (!activeTrackFileName) return -1;
    return library.tracks.findIndex((t) => t.fileName === activeTrackFileName);
  }, [activeTrackFileName, library.tracks]);

  const activeTrack: VideoTrack | null =
    activeTrackIndex >= 0 ? library.tracks[activeTrackIndex] : null;

  const completedFiles = progress?.completedFiles ?? [];
  const currentPlaybackRate: PlaybackSpeed =
    (progress?.playbackRate as PlaybackSpeed | undefined) ?? 1;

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

  const handleSelectTrack = useCallback(
    (track: VideoTrack) => {
      const isDone = completedFiles.includes(track.fileName);
      const savedEntry = fileProgressMap[track.fileName];
      const resumeAt =
        !isDone && savedEntry && savedEntry.timestamp > 0
          ? getResumeTimestamp(savedEntry.timestamp)
          : 0;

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

  const handleReachCompletion = useCallback(
    (track: VideoTrack, duration: number) => {
      const updatedMap = saveFileProgressEntry(track.fileName, duration, duration);
      setFileProgressMap(updatedMap);

      const idx = library.tracks.findIndex((t) => t.fileName === track.fileName);
      const nextTrack =
        idx >= 0 && idx + 1 < library.tracks.length ? library.tracks[idx + 1] : null;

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

  const handleTrackEnded = useCallback(
    (track: VideoTrack, duration: number) => {
      handleReachCompletion(track, duration);

      const idx = library.tracks.findIndex((t) => t.fileName === track.fileName);
      const nextTrack =
        idx >= 0 && idx + 1 < library.tracks.length ? library.tracks[idx + 1] : null;

      if (nextTrack) {
        showNotice(`Completed ${track.displayName}. Auto-advancing to ${nextTrack.displayName}.`);
        launchTrack(nextTrack, 0, true);
      } else {
        showNotice(
          `MashaAllah! You completed ${track.displayName} — the last Surah in this folder.`
        );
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
      'Reset your saved local video bookmark and completed Surah checkmarks on this device?'
    );
    if (!confirmed) return;
    clearReadingProgress();
    setProgress(null);
    setFileProgressMap({});
    showNotice('Local video reading progress has been reset.');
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
        mode={mode}
        onModeChange={handleModeChange}
        theme={theme}
        onToggleTheme={toggleTheme}
        todayHasanat={dashboardMetrics.todayHasanat}
        folderName={library.folderName}
        trackCount={library.tracks.length}
        completedCount={completedInLibraryCount}
        canInstallPwa={pwa.canInstall}
        onInstallPwa={() => void pwa.promptInstall()}
        onChangeFolder={() => void handleChangeFolder()}
        onTogglePlaylist={() => setPlaylistOpen(true)}
        onToggleShortcuts={() => setShortcutsOpen(true)}
        onGoHome={() => {
          setActiveNightSunnahId(null);
          setActiveSurahNumber(null);
          setActiveTrackFileName(null);
        }}
      />

      <main className="app-main">
        {bannerNotice && (
          <div className="banner-notice" role="status" aria-live="polite">
            {bannerNotice}
          </div>
        )}

        {mode === 'dashboard' ? (
          activeNightSunnahId ? (
            <NightSunnahReader
              initialItemId={activeNightSunnahId}
              completedIds={dashboardMetrics.todayLog.nightSunnahCompletedIds}
              repeatsById={dashboardMetrics.todayLog.nightSunnahRepeats}
              reciterId={selectedReciterId}
              playbackRate={quranPlaybackRate}
              showTransliteration={showTransliteration}
              showTranslation={showTranslation}
              arabicFontSize={arabicFontSize}
              onReciterChange={handleSelectReciter}
              onPlaybackRateChange={handleQuranRateChange}
              onToggleTransliteration={handleToggleTransliteration}
              onToggleTranslation={handleToggleTranslation}
              onAyahCompleted={handleCreditAyahLetters}
              onNightItemProgress={handleNightItemAudioProgress}
              onBackDashboard={() => setActiveNightSunnahId(null)}
            />
          ) : (
            <DashboardView
              profile={dashboardState.profile}
              metrics={dashboardMetrics}
              quranProgress={quranProgress}
              onContinueQuran={handleContinueQuran}
              onBrowseQuran={() => handleModeChange('quran')}
              onOpenReelStudio={() => handleModeChange('reels')}
              onStartNightSunnah={handleStartNightSunnah}
              onToggleNightItem={handleToggleNightItem}
              onUpdateProfile={handleUpdateProfile}
            />
          )
        ) : mode === 'reels' ? (
          <ReelStudio surahs={surahs} defaultReciterId={selectedReciterId} />
        ) : mode === 'quran' ? (
          activeSurahNumber !== null ? (
            <QuranReadAlongPlayer
              surahNumber={activeSurahNumber}
              initialAyahNumber={quranInitialAyah}
              autoPlayOnLoad={quranAutoPlay}
              playbackSessionId={quranSessionId}
              reciterId={selectedReciterId}
              playbackRate={quranPlaybackRate}
              showTransliteration={showTransliteration}
              showTranslation={showTranslation}
              arabicFontSize={arabicFontSize}
              isCompleted={quranCompletedSurahs.includes(activeSurahNumber)}
              onReciterChange={handleSelectReciter}
              onPlaybackRateChange={handleQuranRateChange}
              onToggleTransliteration={handleToggleTransliteration}
              onToggleTranslation={handleToggleTranslation}
              onFontSizeChange={handleFontSizeChange}
              onSaveAyahProgress={handleSaveQuranAyahProgress}
              onAyahRecited={handleCreditAyahLetters}
              onSurahCompleted={handleSurahCompleted}
              onNavigateSurah={(nextNum, autoPlay) => openSurah(nextNum, 1, autoPlay)}
              onToggleSurahDrawer={() => setPlaylistOpen(true)}
              onToggleShortcutsModal={() => setShortcutsOpen(true)}
              onBackHome={() => setActiveSurahNumber(null)}
            />
          ) : (
            <div className="home-stack">
              {quranProgress && (
                <QuranContinueHero
                  progress={quranProgress}
                  onContinue={handleContinueQuran}
                />
              )}

              <QuranSurahBrowser
                surahs={surahs}
                isLoading={surahsLoading}
                error={surahsError}
                selectedReciterId={selectedReciterId}
                bookmarkedSurahNumber={quranProgress?.surahNumber ?? null}
                completedSurahs={quranCompletedSurahs}
                surahProgressMap={surahProgressMap}
                onSelectReciter={handleSelectReciter}
                onSelectSurah={handleSelectSurah}
                onToggleCompleted={handleToggleSurahCompleted}
                onRetryLoad={() => void loadSurahDirectory()}
                onResetProgress={handleResetQuranProgress}
              />
            </div>
          )
        ) : activeTrack ? (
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
            {progress && (
              <ContinueReadingHero
                progress={progress}
                libraryStatus={library.status}
                folderName={library.folderName}
                isBusy={isResuming}
                onContinue={() => void handleContinueReading()}
              />
            )}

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
        <span>
          Quran Read-Along Player ·{' '}
          {mode === 'dashboard'
            ? 'Hasanat Tracker · Streaks · Before-Sleep Sunnah Verses'
            : mode === 'reels'
              ? 'Quran Reel Studio · 9:16 Client-Side MP4 Export'
              : mode === 'quran'
                ? 'AlQuran.cloud Uthmani Script & Synced Audio · Auto-Save Active'
                : '100% Offline Local Video Mode · Auto-Save Active'}
        </span>
      </footer>

      {mode === 'local' ? (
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
      ) : (
        <QuranSurahDrawer
          open={playlistOpen}
          surahs={surahs}
          activeSurahNumber={activeSurahNumber}
          bookmarkedSurahNumber={quranProgress?.surahNumber ?? null}
          completedSurahs={quranCompletedSurahs}
          surahProgressMap={surahProgressMap}
          onClose={() => setPlaylistOpen(false)}
          onSelectSurah={handleSelectSurah}
          onToggleCompleted={handleToggleSurahCompleted}
        />
      )}

      <KeyboardShortcutsModal
        open={shortcutsOpen}
        mode={mode === 'local' ? 'local' : 'quran'}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
};

export default App;
