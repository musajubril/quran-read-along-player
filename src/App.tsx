import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { AuthModal } from './components/AuthModal';
import { ContinueReadingHero } from './components/ContinueReadingHero';
import { DashboardView } from './components/DashboardView';
import { FocusLockOverlay } from './components/FocusLockOverlay';
import { FolderConnectCard } from './components/FolderConnectCard';
import { Header } from './components/Header';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { NightSunnahCelebrationModal } from './components/NightSunnahCelebrationModal';
import { NightSunnahReader } from './components/NightSunnahReader';
import { PlaylistDrawer } from './components/PlaylistDrawer';
import { QuranContinueHero } from './components/QuranContinueHero';
import { QuranReadAlongPlayer } from './components/QuranReadAlongPlayer';
import { QuranSurahBrowser } from './components/QuranSurahBrowser';
import { QuranSurahDrawer } from './components/QuranSurahDrawer';
import { ReadAlongPlayer } from './components/ReadAlongPlayer';
import { ReelStudio } from './components/ReelStudio';
import { SunnahRoutineReader } from './components/SunnahRoutineReader';
import { SurahLibraryGrid } from './components/SurahLibraryGrid';
import {
  DEFAULT_ARABIC_FONT_ID,
  getArabicFont,
  type ArabicFontId,
} from './data/arabicFonts';
import { type NightSunnahId } from './data/nightSunnah';
import {
  getRequiredWeeklyIds,
  WEEKLY_JUMUAH_ITEMS,
  type SunnahRoutineSpec,
  type WeeklyJumuahId,
} from './data/sunnahRoutines';
import { useMediaLibrary } from './hooks/useMediaLibrary';
import { usePrayerTimes } from './hooks/usePrayerTimes';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useTheme } from './hooks/useTheme';
import { supabase } from './lib/supabase';
import {
  pushBookmarkToCloud,
  pushDayLogToCloud,
  pushProfileToCloud,
  syncAndMergeOnSignIn,
} from './services/cloudSync';
import {
  loadNightReminderPrefs,
  saveNightReminderPrefs,
  type NightReminderPrefs,
} from './services/pushNotifications';
import { DEFAULT_RECITER_ID, fetchSurahList } from './services/quranApi';
import {
  computeDashboardMetrics,
  creditReadingActivity,
  getRequiredNightIds,
  loadDashboardState,
  recordDailyRoutineProgress,
  saveDashboardState,
  toggleNightSunnahItem,
  toggleWeeklyJumuahItem,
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
import { getLocalDateKey } from './utils/hasanat';

export const App: React.FC = () => {
  const library = useMediaLibrary();
  const pwa = usePwaInstall();
  const { theme, toggleTheme } = useTheme();
  const prayer = usePrayerTimes();

  // --- Supabase Auth & Cloud Sync State ---
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);

  // Mode switcher: Dashboard | Quran & Reciters | Reel Studio | Local Videos
  const [mode, setMode] = useState<AppMode>(() => loadSavedAppMode() ?? 'dashboard');

  // --- Dashboard, Hasanat, Night Sunnah, Reminders & Focus Lock-In State ---
  const [dashboardState, setDashboardState] = useState<DashboardState>(() =>
    loadDashboardState()
  );
  const [reminderPrefs, setReminderPrefs] = useState<NightReminderPrefs>(() =>
    loadNightReminderPrefs()
  );
  const [activeNightSunnahId, setActiveNightSunnahId] = useState<NightSunnahId | null>(null);
  const [activeWeeklyItemId, setActiveWeeklyItemId] = useState<WeeklyJumuahId | null>(null);
  const [activeDailyRoutine, setActiveDailyRoutine] = useState<SunnahRoutineSpec | null>(null);
  const [activeFocusMinutes, setActiveFocusMinutes] = useState<number | null>(null);
  const [dashboardCelebration, setDashboardCelebration] = useState<{
    title: string;
    subtitle: string;
    duaQuote: string;
    duaMeaning: string;
    streakCount: number;
    streakLabel: string;
    streakUnitSingular: string;
    streakUnitPlural: string;
    completedCount: number;
    totalRequired: number;
  } | null>(null);

  const dashboardMetrics = useMemo(
    () => computeDashboardMetrics(dashboardState, prayer.schedule.now, prayer.schedule.jumuahWeekKey),
    [dashboardState, prayer.schedule.now, prayer.schedule.jumuahWeekKey]
  );
  const requiredNightIds = useMemo(
    () => getRequiredNightIds(dashboardState.profile.nightGoalPreset),
    [dashboardState.profile.nightGoalPreset]
  );
  const requiredWeeklyIds = useMemo(
    () => getRequiredWeeklyIds(dashboardState.profile.weeklyGoalPreset),
    [dashboardState.profile.weeklyGoalPreset]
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
  const [arabicFont, setArabicFont] = useState<ArabicFontId>(
    () => loadQuranProgress()?.arabicFont ?? DEFAULT_ARABIC_FONT_ID
  );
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

  // Refs for latest state during cloud merge
  const dashboardStateRef = useRef(dashboardState);
  const quranProgressRef = useRef(quranProgress);
  const surahMapRef = useRef(surahProgressMap);
  const arabicFontRef = useRef(arabicFont);
  dashboardStateRef.current = dashboardState;
  quranProgressRef.current = quranProgress;
  surahMapRef.current = surahProgressMap;
  arabicFontRef.current = arabicFont;

  const showNotice = useCallback((message: string) => {
    setBannerNotice(message);
    window.setTimeout(() => {
      setBannerNotice((prev) => (prev === message ? null : prev));
    }, 4500);
  }, []);

  // Apply chosen Arabic calligraphy font globally via CSS variable
  useEffect(() => {
    const fontOpt = getArabicFont(arabicFont);
    document.documentElement.style.setProperty('--font-arabic', fontOpt.cssFamily);
  }, [arabicFont]);

  // Handle deep-link URLs from Bedtime Push Notifications or iOS/Android Shortcuts
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view');
    if (view === 'night-sunnah') {
      setMode('dashboard');
      setActiveNightSunnahId('ayatul-kursi');
      window.history.replaceState({}, '', window.location.pathname);
    } else if (view === 'reels') {
      setMode('reels');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Supabase Auth session hydration & two-way cloud merge on sign-in
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    const handleUserSignedIn = async (user: User) => {
      setIsSyncingCloud(true);
      try {
        const metaName =
          (user.user_metadata?.display_name as string | undefined) ||
          user.email?.split('@')[0] ||
          'Reader';

        const merged = await syncAndMergeOnSignIn(
          user.id,
          metaName,
          dashboardStateRef.current,
          quranProgressRef.current,
          surahMapRef.current,
          arabicFontRef.current
        );

        if (!active || !merged) return;

        saveDashboardState(merged.dashboardState);
        setDashboardState(merged.dashboardState);

        if (merged.quranProgress) {
          saveQuranProgress(merged.quranProgress);
          setQuranProgress(merged.quranProgress);
          setSelectedReciterId(merged.quranProgress.reciterId);
          setQuranPlaybackRate(merged.quranProgress.playbackRate);
          setShowTransliteration(merged.quranProgress.showTransliteration);
          setShowTranslation(merged.quranProgress.showTranslation);
          setArabicFontSize(merged.quranProgress.arabicFontSize);
        }

        setSurahProgressMap(merged.surahProgressMap);
        setArabicFont(merged.arabicFont);

        saveNightReminderPrefs(merged.reminderSettings);
        setReminderPrefs(merged.reminderSettings);
      } catch {
        // Keep local data untouched if offline
      } finally {
        if (active) setIsSyncingCloud(false);
      }
    };

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data.session?.user ?? null;
      setAuthUser(user);
      if (user) {
        void handleUserSignedIn(user);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const user = session?.user ?? null;
      setAuthUser(user);
      if (user) {
        void handleUserSignedIn(user);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAuthUser(null);
    showNotice('Signed out. Your progress remains saved locally on this device.');
  }, [showNotice]);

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
    setActiveWeeklyItemId(null);
    setActiveDailyRoutine(null);
    setPlaylistOpen(false);
    setBannerNotice(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // =========================================================================
  // Dashboard, Hasanat, Night Sunnah, Reminders & Focus Lock-In Handlers
  // =========================================================================

  const handleCreditAyahLetters = useCallback(
    (letters: number) => {
      setDashboardState((prev) => {
        const next = creditReadingActivity(prev, letters, 1);
        const todayLog = next.logsByDate[getLocalDateKey()];
        if (authUser && todayLog) {
          void pushDayLogToCloud(authUser.id, todayLog);
        }
        return next;
      });
    },
    [authUser]
  );

  const handleUpdateProfile = useCallback(
    (patch: Partial<DashboardProfile>) => {
      setDashboardState((prev) => {
        const next = updateDashboardProfile(prev, patch);
        if (authUser) {
          void pushProfileToCloud(authUser.id, {
            display_name: next.profile.displayName,
            daily_hasanat_goal: next.profile.dailyHasanatGoal,
            night_goal_preset: next.profile.nightGoalPreset,
          });
        }
        return next;
      });
    },
    [authUser]
  );

  const handleToggleNightItem = useCallback(
    (itemId: NightSunnahId) => {
      const todayKey = getLocalDateKey();
      const prevState = dashboardStateRef.current;
      const wasMet = Boolean(prevState.logsByDate[todayKey]?.nightSunnahGoalMet);
      const next = toggleNightSunnahItem(prevState, itemId, { creditEstimatedHasanat: true });
      const todayLog = next.logsByDate[todayKey];

      setDashboardState(next);
      if (!wasMet && todayLog?.nightSunnahGoalMet) {
        const nextMetrics = computeDashboardMetrics(
          next,
          prayer.schedule.now,
          prayer.schedule.jumuahWeekKey
        );
        const req = getRequiredNightIds(next.profile.nightGoalPreset);
        setDashboardCelebration({
          title: 'MashaAllah! Night Sunnah Complete',
          subtitle:
            'May Allah accept your recitation, grant you peaceful rest, and protect you through the night.',
          duaQuote: '“Bismika Allahumma amootu wa ahyaa”',
          duaMeaning: 'In Your name, O Allah, I die and I live.',
          streakCount: Math.max(1, nextMetrics.nightStreakCurrent),
          streakLabel: 'Night Streak',
          streakUnitSingular: 'night',
          streakUnitPlural: 'nights',
          completedCount: req.length,
          totalRequired: req.length,
        });
      }
      if (authUser && todayLog) {
        void pushDayLogToCloud(authUser.id, todayLog);
      }
    },
    [authUser, prayer.schedule.now, prayer.schedule.jumuahWeekKey]
  );

  const handleToggleWeeklyItem = useCallback(
    (itemId: WeeklyJumuahId) => {
      const weekKey = prayer.schedule.jumuahWeekKey;
      const prevState = dashboardStateRef.current;
      const wasMet = Boolean(prevState.weeklyLogsByWeekKey?.[weekKey]?.goalMet);
      const next = toggleWeeklyJumuahItem(prevState, itemId, weekKey, {
        creditEstimatedHasanat: true,
      });
      const updatedWeek = next.weeklyLogsByWeekKey[weekKey];
      const todayLog = next.logsByDate[getLocalDateKey()];

      setDashboardState(next);
      if (!wasMet && updatedWeek?.goalMet) {
        const nextMetrics = computeDashboardMetrics(next, prayer.schedule.now, weekKey);
        const req = getRequiredWeeklyIds(next.profile.weeklyGoalPreset);
        setDashboardCelebration({
          title: 'MashaAllah! Jumu’ah Sunnah Complete',
          subtitle:
            'May Allah illuminate your week with light between this Friday and the next, and accept your recitation.',
          duaQuote: '“A light shining between the two Fridays”',
          duaMeaning: 'Virtue of Surah Al-Kahf on Jumu’ah (Al-Hakim / Al-Bayhaqi, Sahih).',
          streakCount: Math.max(1, nextMetrics.weeklyStreakCurrent),
          streakLabel: 'Jumu’ah Streak',
          streakUnitSingular: 'week',
          streakUnitPlural: 'weeks',
          completedCount: req.length,
          totalRequired: req.length,
        });
      }
      if (authUser && todayLog) {
        void pushDayLogToCloud(authUser.id, todayLog);
      }
    },
    [authUser, prayer.schedule.jumuahWeekKey, prayer.schedule.now]
  );

  const handleWeeklyItemAudioComplete = useCallback(
    (itemId: WeeklyJumuahId) => {
      const weekKey = prayer.schedule.jumuahWeekKey;
      setDashboardState((prev) =>
        toggleWeeklyJumuahItem(prev, itemId, weekKey, { forceComplete: true })
      );
    },
    [prayer.schedule.jumuahWeekKey]
  );

  const handleToggleDailyRoutine = useCallback(
    (routineId: string) => {
      const todayKey = getLocalDateKey();
      const prevState = dashboardStateRef.current;
      const wasDone = Boolean(
        prevState.logsByDate[todayKey]?.dailyRoutineCompletedIds?.includes(routineId)
      );
      const next = recordDailyRoutineProgress(prevState, routineId, {
        creditEstimatedHasanat: true,
      });
      const todayLog = next.logsByDate[todayKey];
      setDashboardState(next);

      if (
        !wasDone &&
        routineId === 'daily-ikhlas-10' &&
        todayLog?.dailyRoutineCompletedIds?.includes('daily-ikhlas-10')
      ) {
        const nextMetrics = computeDashboardMetrics(
          next,
          prayer.schedule.now,
          prayer.schedule.jumuahWeekKey
        );
        setDashboardCelebration({
          title: 'MashaAllah! Surah Al-Ikhlas × 10 Complete',
          subtitle:
            'Reciting Surah Al-Ikhlas ten times carries the promised reward of a house built in Paradise.',
          duaQuote: '“Qul Huwa Allahu Ahad”',
          duaMeaning: 'Equal in reward to one-third of the Quran (Sahih al-Jami 6472).',
          streakCount: Math.max(1, nextMetrics.currentStreak),
          streakLabel: 'Daily Streak',
          streakUnitSingular: 'day',
          streakUnitPlural: 'days',
          completedCount: 10,
          totalRequired: 10,
        });
      }
      if (authUser && todayLog) {
        void pushDayLogToCloud(authUser.id, todayLog);
      }
    },
    [authUser, prayer.schedule.now, prayer.schedule.jumuahWeekKey]
  );

  const handleIncrementDailyRoutine = useCallback(
    (routineId: string, creditEstimated = true) => {
      const todayKey = getLocalDateKey();
      const prevState = dashboardStateRef.current;
      const wasDone = Boolean(
        prevState.logsByDate[todayKey]?.dailyRoutineCompletedIds?.includes(routineId)
      );
      const next = recordDailyRoutineProgress(prevState, routineId, {
        incrementRepeat: true,
        creditEstimatedHasanat: creditEstimated,
      });
      const todayLog = next.logsByDate[todayKey];
      setDashboardState(next);

      if (
        !wasDone &&
        routineId === 'daily-ikhlas-10' &&
        todayLog?.dailyRoutineCompletedIds?.includes('daily-ikhlas-10')
      ) {
        const nextMetrics = computeDashboardMetrics(
          next,
          prayer.schedule.now,
          prayer.schedule.jumuahWeekKey
        );
        setDashboardCelebration({
          title: 'MashaAllah! Surah Al-Ikhlas × 10 Complete',
          subtitle:
            'Reciting Surah Al-Ikhlas ten times carries the promised reward of a house built in Paradise.',
          duaQuote: '“Qul Huwa Allahu Ahad”',
          duaMeaning: 'Equal in reward to one-third of the Quran (Sahih al-Jami 6472).',
          streakCount: Math.max(1, nextMetrics.currentStreak),
          streakLabel: 'Daily Streak',
          streakUnitSingular: 'day',
          streakUnitPlural: 'days',
          completedCount: 10,
          totalRequired: 10,
        });
      }
      if (authUser && todayLog) {
        void pushDayLogToCloud(authUser.id, todayLog);
      }
    },
    [authUser, prayer.schedule.now, prayer.schedule.jumuahWeekKey]
  );

  const handleNightItemAudioProgress = useCallback(
    (itemId: NightSunnahId, incrementRepeat: boolean) => {
      setDashboardState((prev) => {
        const next = toggleNightSunnahItem(prev, itemId, { incrementRepeat });
        const todayLog = next.logsByDate[getLocalDateKey()];
        if (authUser && todayLog) {
          void pushDayLogToCloud(authUser.id, todayLog);
        }
        return next;
      });
    },
    [authUser]
  );

  const handleUpdateReminderPrefs = useCallback(
    (patch: Partial<NightReminderPrefs>) => {
      setReminderPrefs((prev) => {
        const next: NightReminderPrefs = { ...prev, ...patch };
        saveNightReminderPrefs(next);
        if (authUser) {
          void pushProfileToCloud(authUser.id, {
            night_reminder_enabled: next.enabled,
            night_reminder_time: next.time,
            timezone: next.timezone,
            focus_duration_minutes: next.focusMinutes,
          });
        }
        return next;
      });
    },
    [authUser]
  );

  const handleStartNightSunnah = useCallback((startItemId?: NightSunnahId) => {
    setMode('dashboard');
    saveAppMode('dashboard');
    setActiveWeeklyItemId(null);
    setActiveDailyRoutine(null);
    setActiveNightSunnahId(startItemId ?? 'ayatul-kursi');
  }, []);

  const handleStartWeeklyJumuah = useCallback((startItemId?: WeeklyJumuahId) => {
    setMode('dashboard');
    saveAppMode('dashboard');
    setActiveNightSunnahId(null);
    setActiveDailyRoutine(null);
    setActiveWeeklyItemId(startItemId ?? 'kahf');
  }, []);

  const handleOpenDailyReader = useCallback((routine: SunnahRoutineSpec) => {
    setMode('dashboard');
    saveAppMode('dashboard');
    setActiveNightSunnahId(null);
    setActiveWeeklyItemId(null);
    setActiveDailyRoutine(routine);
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
      if (authUser) void pushProfileToCloud(authUser.id, { preferred_reciter: reciterId });
    },
    [updateQuranPrefs, authUser]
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
      if (authUser) void pushProfileToCloud(authUser.id, { show_transliteration: next });
      return next;
    });
  }, [updateQuranPrefs, authUser]);

  const handleToggleTranslation = useCallback(() => {
    setShowTranslation((prev) => {
      const next = !prev;
      updateQuranPrefs({ showTranslation: next });
      if (authUser) void pushProfileToCloud(authUser.id, { show_translation: next });
      return next;
    });
  }, [updateQuranPrefs, authUser]);

  const handleFontSizeChange = useCallback(
    (size: QuranReadingProgress['arabicFontSize']) => {
      setArabicFontSize(size);
      updateQuranPrefs({ arabicFontSize: size });
      if (authUser) void pushProfileToCloud(authUser.id, { arabic_font_size: size });
    },
    [updateQuranPrefs, authUser]
  );

  const handleArabicFontChange = useCallback(
    (font: ArabicFontId) => {
      setArabicFont(font);
      updateQuranPrefs({ arabicFont: font });
      if (authUser) void pushProfileToCloud(authUser.id, { arabic_font: font });
    },
    [updateQuranPrefs, authUser]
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
    if (!quranProgress) {
      openSurah(1, 1, true);
      return;
    }
    openSurah(quranProgress.surahNumber, quranProgress.ayahNumberInSurah, true);
  }, [quranProgress, openSurah]);

  const handleStartFocusSession = useCallback(
    (minutes: number, target: 'continue' | 'night-sunnah') => {
      setActiveFocusMinutes(minutes);
      if (target === 'night-sunnah') {
        handleStartNightSunnah('ayatul-kursi');
      } else {
        handleContinueQuran();
      }
    },
    [handleStartNightSunnah, handleContinueQuran]
  );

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
          arabicFont,
          completedSurahs: prev?.completedSurahs ?? [],
          updatedAt: Date.now(),
        };
        saveQuranProgress(next);
        if (authUser) void pushBookmarkToCloud(authUser.id, next, nextMap);
        return next;
      });
    },
    [
      selectedReciterId,
      quranPlaybackRate,
      showTransliteration,
      showTranslation,
      arabicFontSize,
      arabicFont,
      authUser,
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
          arabicFont,
          completedSurahs: merged,
          updatedAt: Date.now(),
        };
        saveQuranProgress(next);
        if (authUser) void pushBookmarkToCloud(authUser.id, next, surahMapRef.current);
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
      arabicFont,
      authUser,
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
          arabicFont: prev?.arabicFont ?? arabicFont,
          completedSurahs: nextCompleted,
          updatedAt: Date.now(),
        };
        saveQuranProgress(next);
        if (authUser) void pushBookmarkToCloud(authUser.id, next, surahMapRef.current);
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
      arabicFont,
      authUser,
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

  const isInReaderView = Boolean(
    (mode === 'dashboard' &&
      (activeNightSunnahId || activeWeeklyItemId || activeDailyRoutine)) ||
      (mode === 'quran' && activeSurahNumber !== null) ||
      (mode === 'local' && activeTrack)
  );

  const hasActiveSunnahBadge =
    (prayer.schedule.isNightWindow && !dashboardMetrics.nightSunnahCompletedToday) ||
    (prayer.schedule.isJumuahWindow && !dashboardMetrics.weeklyJumuahCompletedThisWeek);

  return (
    <div className={`app-shell ${isInReaderView ? 'app-shell-reader' : ''}`}>
      {activeFocusMinutes !== null ? (
        <FocusLockOverlay
          durationMinutes={activeFocusMinutes}
          onExit={() => setActiveFocusMinutes(null)}
        />
      ) : (
        <Header
          mode={mode}
          onModeChange={handleModeChange}
          theme={theme}
          onToggleTheme={toggleTheme}
          userEmail={authUser?.email ?? null}
          isSyncingCloud={isSyncingCloud}
          onOpenAuth={() => setAuthModalOpen(true)}
          onSignOut={() => void handleSignOut()}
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
            setActiveWeeklyItemId(null);
            setActiveDailyRoutine(null);
            setActiveSurahNumber(null);
            setActiveTrackFileName(null);
          }}
        />
      )}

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
              requiredNightIds={requiredNightIds}
              nightStreak={dashboardMetrics.nightStreakCurrent}
              todayHasanat={dashboardMetrics.todayHasanat}
              repeatsById={dashboardMetrics.todayLog.nightSunnahRepeats}
              reciterId={selectedReciterId}
              playbackRate={quranPlaybackRate}
              showTransliteration={showTransliteration}
              showTranslation={showTranslation}
              arabicFontSize={arabicFontSize}
              arabicFont={arabicFont}
              onReciterChange={handleSelectReciter}
              onPlaybackRateChange={handleQuranRateChange}
              onToggleTransliteration={handleToggleTransliteration}
              onToggleTranslation={handleToggleTranslation}
              onArabicFontChange={handleArabicFontChange}
              onAyahCompleted={handleCreditAyahLetters}
              onNightItemProgress={handleNightItemAudioProgress}
              onBackDashboard={() => setActiveNightSunnahId(null)}
            />
          ) : activeWeeklyItemId ? (
            <SunnahRoutineReader
              items={WEEKLY_JUMUAH_ITEMS}
              initialItemId={activeWeeklyItemId}
              modeBadgeLabel="Weekly Jumu'ah"
              completedIds={dashboardMetrics.currentWeekLog.completedIds}
              requiredIds={requiredWeeklyIds}
              repeatsById={{}}
              streakCount={dashboardMetrics.weeklyStreakCurrent}
              streakLabel="Jumu'ah Streak"
              streakUnitSingular="week"
              streakUnitPlural="weeks"
              celebrationTitle="MashaAllah! Jumu’ah Sunnah Complete"
              celebrationSubtitle="May Allah illuminate your week with light between this Friday and the next, and accept your recitation."
              celebrationDuaQuote="“A light shining between the two Fridays”"
              celebrationDuaMeaning="Virtue of reciting Surah Al-Kahf on Jumu’ah (Al-Hakim / Al-Bayhaqi, Sahih)."
              todayHasanat={dashboardMetrics.todayHasanat}
              reciterId={selectedReciterId}
              playbackRate={quranPlaybackRate}
              showTransliteration={showTransliteration}
              showTranslation={showTranslation}
              arabicFontSize={arabicFontSize}
              arabicFont={arabicFont}
              onReciterChange={handleSelectReciter}
              onPlaybackRateChange={handleQuranRateChange}
              onToggleTransliteration={handleToggleTransliteration}
              onToggleTranslation={handleToggleTranslation}
              onArabicFontChange={handleArabicFontChange}
              onAyahCompleted={handleCreditAyahLetters}
              onItemPassCompleted={(id) => handleWeeklyItemAudioComplete(id as WeeklyJumuahId)}
              onBackDashboard={() => setActiveWeeklyItemId(null)}
            />
          ) : activeDailyRoutine ? (
            <SunnahRoutineReader
              items={[activeDailyRoutine]}
              initialItemId={activeDailyRoutine.id}
              modeBadgeLabel="Daily Sunnah"
              completedIds={dashboardMetrics.todayLog.dailyRoutineCompletedIds ?? []}
              requiredIds={[activeDailyRoutine.id]}
              repeatsById={dashboardMetrics.todayLog.dailyRoutineRepeats ?? {}}
              streakCount={dashboardMetrics.currentStreak}
              streakLabel="Daily Streak"
              streakUnitSingular="day"
              streakUnitPlural="days"
              celebrationTitle={`MashaAllah! ${activeDailyRoutine.title} Complete`}
              celebrationSubtitle={activeDailyRoutine.virtueNote}
              celebrationDuaQuote="“SubhanAllahi wa bihamdihi”"
              celebrationDuaMeaning="May Allah accept your daily remembrance and bless your time."
              todayHasanat={dashboardMetrics.todayHasanat}
              reciterId={selectedReciterId}
              playbackRate={quranPlaybackRate}
              showTransliteration={showTransliteration}
              showTranslation={showTranslation}
              arabicFontSize={arabicFontSize}
              arabicFont={arabicFont}
              onReciterChange={handleSelectReciter}
              onPlaybackRateChange={handleQuranRateChange}
              onToggleTransliteration={handleToggleTransliteration}
              onToggleTranslation={handleToggleTranslation}
              onArabicFontChange={handleArabicFontChange}
              onAyahCompleted={handleCreditAyahLetters}
              onItemPassCompleted={(id) => handleIncrementDailyRoutine(id, false)}
              onBackDashboard={() => setActiveDailyRoutine(null)}
            />
          ) : (
            <DashboardView
              profile={dashboardState.profile}
              metrics={dashboardMetrics}
              prayerSchedule={prayer.schedule}
              isLocatingPrayer={prayer.isLocating}
              prayerLocationError={prayer.locationError}
              quranProgress={quranProgress}
              userId={authUser?.id ?? null}
              userEmail={authUser?.email ?? null}
              reminderPrefs={reminderPrefs}
              onContinueQuran={handleContinueQuran}
              onBrowseQuran={() => handleModeChange('quran')}
              onOpenReelStudio={() => handleModeChange('reels')}
              onOpenAuth={() => setAuthModalOpen(true)}
              onStartNightSunnah={handleStartNightSunnah}
              onToggleNightItem={handleToggleNightItem}
              onStartWeeklyJumuah={handleStartWeeklyJumuah}
              onToggleWeeklyItem={handleToggleWeeklyItem}
              onToggleDailyRoutine={handleToggleDailyRoutine}
              onIncrementDailyRoutine={(id) => handleIncrementDailyRoutine(id, true)}
              onOpenDailyReader={handleOpenDailyReader}
              onRequestGpsLocation={() => void prayer.requestGpsLocation()}
              onResetPrayerLocation={prayer.resetToAutoLocation}
              onChangePrayerMethod={prayer.setMethod}
              onUpdateProfile={handleUpdateProfile}
              onUpdateReminderPrefs={handleUpdateReminderPrefs}
              onStartFocusSession={handleStartFocusSession}
            />
          )
        ) : mode === 'reels' ? (
          <ReelStudio
            surahs={surahs}
            defaultReciterId={selectedReciterId}
            arabicFont={arabicFont}
            onArabicFontChange={handleArabicFontChange}
          />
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
              arabicFont={arabicFont}
              isCompleted={quranCompletedSurahs.includes(activeSurahNumber)}
              onReciterChange={handleSelectReciter}
              onPlaybackRateChange={handleQuranRateChange}
              onToggleTransliteration={handleToggleTransliteration}
              onToggleTranslation={handleToggleTranslation}
              onFontSizeChange={handleFontSizeChange}
              onArabicFontChange={handleArabicFontChange}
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

      {activeFocusMinutes === null && (
        <footer className="app-footer">
          <span>
            Quran Read-Along Player ·{' '}
            {mode === 'dashboard'
              ? 'Hasanat Tracker · Streaks · Before-Sleep Sunnah · Cloud Sync'
              : mode === 'reels'
                ? 'Quran Reel Studio · 9:16 Client-Side MP4 Export'
                : mode === 'quran'
                  ? 'AlQuran.cloud Uthmani Script & Synced Audio · Auto-Save Active'
                  : '100% Offline Local Video Mode · Auto-Save Active'}
          </span>
        </footer>
      )}

      {activeFocusMinutes === null && !isInReaderView && (
        <MobileBottomNav
          mode={mode}
          onModeChange={handleModeChange}
          hasActiveSunnahBadge={hasActiveSunnahBadge}
        />
      )}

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

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      <NightSunnahCelebrationModal
        open={Boolean(dashboardCelebration)}
        sessionHasanat={0}
        todayHasanat={dashboardMetrics.todayHasanat}
        nightStreak={dashboardCelebration?.streakCount ?? 1}
        completedCount={dashboardCelebration?.completedCount ?? 1}
        totalRequired={dashboardCelebration?.totalRequired ?? 1}
        autoReturnToDashboard={false}
        title={dashboardCelebration?.title}
        subtitle={dashboardCelebration?.subtitle}
        duaQuote={dashboardCelebration?.duaQuote}
        duaMeaning={dashboardCelebration?.duaMeaning}
        streakLabel={dashboardCelebration?.streakLabel}
        streakUnitSingular={dashboardCelebration?.streakUnitSingular}
        streakUnitPlural={dashboardCelebration?.streakUnitPlural}
        onReturnToDashboard={() => setDashboardCelebration(null)}
        onStay={() => setDashboardCelebration(null)}
      />
    </div>
  );
};

export default App;
