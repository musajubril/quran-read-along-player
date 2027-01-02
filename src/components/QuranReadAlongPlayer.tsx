import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookA,
  BookOpenText,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Gauge,
  History,
  Keyboard,
  Languages,
  ListVideo,
  Maximize2,
  Mic,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  RotateCcw,
  ScrollText,
  SkipBack,
  SkipForward,
  Sparkles,
  Sun,
  Type,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ARABIC_FONT_OPTIONS,
  type ArabicFontId,
} from '../data/arabicFonts';
import {
  getSurahRevelationOrder,
  getSurahSeerahEra,
} from '../data/seerahTimeline';
import { useRepeatAfterMe } from '../hooks/useRepeatAfterMe';
import { useWakeLock } from '../hooks/useWakeLock';
import { ReciterCombobox } from './ReciterCombobox';
import { RepeatAfterMeBar } from './RepeatAfterMeBar';
import { TafsirContextSheet, type TafsirSheetTab } from './TafsirContextSheet';
import {
  fetchSurahDetail,
  getReciterById,
  toArabicIndicDigits,
} from '../services/quranApi';
import { fetchSurahAsbabAlNuzul } from '../services/tafsirApi';
import { ALLOWED_SPEEDS } from '../storage/progressStore';
import type { PlaybackSpeed } from '../types';
import type {
  AyahLoopState,
  QuranReadingProgress,
  SurahDetail,
} from '../types/quran';
import { formatTime } from '../utils/format';
import { countArabicLetters, formatHasanat, HASANAT_PER_LETTER } from '../utils/hasanat';

interface QuranReadAlongPlayerProps {
  surahNumber: number;
  initialAyahNumber: number;
  autoPlayOnLoad: boolean;
  playbackSessionId: number;
  reciterId: string;
  playbackRate: PlaybackSpeed;
  showTransliteration: boolean;
  showTranslation: boolean;
  arabicFontSize: QuranReadingProgress['arabicFontSize'];
  arabicFont: ArabicFontId;
  isCompleted: boolean;
  onReciterChange: (reciterId: string) => void;
  onPlaybackRateChange: (rate: PlaybackSpeed) => void;
  onToggleTransliteration: () => void;
  onToggleTranslation: () => void;
  onFontSizeChange: (size: QuranReadingProgress['arabicFontSize']) => void;
  onArabicFontChange: (font: ArabicFontId) => void;
  onSaveAyahProgress: (
    surahNumber: number,
    surahEnglishName: string,
    surahArabicName: string,
    ayahNumberInSurah: number,
    totalAyahs: number
  ) => void;
  onAyahRecited: (letters: number) => void;
  onSurahCompleted: (surahNumber: number) => void;
  onNavigateSurah: (nextSurahNumber: number, autoPlay: boolean) => void;
  onToggleSurahDrawer: () => void;
  onToggleShortcutsModal: () => void;
  onBackHome: () => void;
  minimized?: boolean;
  externalPauseToken?: number;
  onExpandPlayer?: () => void;
  onClosePlayer?: () => void;
}

const FONT_SIZES: Array<{ key: QuranReadingProgress['arabicFontSize']; label: string }> = [
  { key: 'sm', label: 'S' },
  { key: 'md', label: 'M' },
  { key: 'lg', label: 'L' },
  { key: 'xl', label: 'XL' },
];

export const QuranReadAlongPlayer: React.FC<QuranReadAlongPlayerProps> = ({
  surahNumber,
  initialAyahNumber,
  autoPlayOnLoad,
  playbackSessionId,
  reciterId,
  playbackRate,
  showTransliteration,
  showTranslation,
  arabicFontSize,
  arabicFont,
  isCompleted,
  onReciterChange,
  onPlaybackRateChange,
  onToggleTransliteration,
  onToggleTranslation,
  onFontSizeChange,
  onArabicFontChange,
  onSaveAyahProgress,
  onAyahRecited,
  onSurahCompleted,
  onNavigateSurah,
  onToggleSurahDrawer,
  onToggleShortcutsModal,
  onBackHome,
  minimized = false,
  externalPauseToken = 0,
  onExpandPlayer,
  onClosePlayer,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const ayahElementsRef = useRef<Record<number, HTMLDivElement | null>>({});

  const [detail, setDetail] = useState<SurahDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeAyahIndex, setActiveAyahIndex] = useState(
    Math.max(0, initialAyahNumber - 1)
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [ayahTime, setAyahTime] = useState(0);
  const [ayahDuration, setAyahDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [autoScroll, setAutoScroll] = useState(true);
  const [loop, setLoop] = useState<AyahLoopState>({
    startAyah: null,
    endAyah: null,
    active: false,
  });
  const [toast, setToast] = useState<string | null>(null);
  const [sessionHasanat, setSessionHasanat] = useState<number>(0);
  const [asbabMap, setAsbabMap] = useState<Record<number, string>>({});
  const [tafsirSheet, setTafsirSheet] = useState<{
    open: boolean;
    tab: TafsirSheetTab;
    ayahIndex: number | null;
  }>({ open: false, tab: 'tafsir', ayahIndex: null });

  const shouldPlayNextLoadRef = useRef<boolean>(autoPlayOnLoad);
  const usedFallbackRef = useRef<boolean>(false);
  const loadedAudioUrlRef = useRef<string>('');
  const pendingSeekSecRef = useRef<number | null>(null);
  const segmentEndedRef = useRef<boolean>(false);
  const toastTimerRef = useRef<number | null>(null);
  const detailRef = useRef<SurahDetail | null>(null);
  const activeIndexRef = useRef<number>(activeAyahIndex);
  const playbackRateRef = useRef<PlaybackSpeed>(playbackRate);

  detailRef.current = detail;
  activeIndexRef.current = activeAyahIndex;
  playbackRateRef.current = playbackRate;

  const applyPlaybackSettings = useCallback((audio: HTMLAudioElement, rate: PlaybackSpeed) => {
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
    audio.preservesPitch = true;
    audio.mozPreservesPitch = true;
    audio.webkitPreservesPitch = true;
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1800);
  }, []);

  const repeatAfterMe = useRepeatAfterMe({
    currentPlaybackRate: playbackRate,
    onPlaybackRateChange,
    onToast: showToast,
  });
  const {
    resetForNewAyah: resetRepeatForNewAyah,
    markPlaying: markRepeatPlaying,
    markPausedByUser: markRepeatPausedByUser,
  } = repeatAfterMe;

  const wakeLock = useWakeLock(isPlaying || repeatAfterMe.phase === 'your-turn');

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const persistCurrentAyah = useCallback(() => {
    const currentDetail = detailRef.current;
    if (!currentDetail || currentDetail.ayahs.length === 0) return;
    const clampedIdx = Math.min(
      Math.max(0, activeIndexRef.current),
      currentDetail.ayahs.length - 1
    );
    const ayah = currentDetail.ayahs[clampedIdx];
    onSaveAyahProgress(
      currentDetail.surah.number,
      currentDetail.surah.englishName,
      currentDetail.surah.name,
      ayah.numberInSurah,
      currentDetail.surah.numberOfAyahs
    );
  }, [onSaveAyahProgress]);

  // Fetch Surah text + reciter audio URLs whenever surahNumber or reciterId changes
  useEffect(() => {
    let cancelled = false;
    repeatAfterMe.resetForNewAyah(false);
    setIsLoading(true);
    setLoadError(null);
    setAudioError(null);
    setLoop({ startAyah: null, endAyah: null, active: false });

    const isSameSurahReciterSwitch =
      detailRef.current !== null && detailRef.current.surah.number === surahNumber;
    const targetIdx = isSameSurahReciterSwitch
      ? activeIndexRef.current
      : Math.max(0, initialAyahNumber - 1);

    shouldPlayNextLoadRef.current = isSameSurahReciterSwitch
      ? isPlaying
      : autoPlayOnLoad;

    async function loadSurah() {
      try {
        const fetched = await fetchSurahDetail(surahNumber, reciterId);
        if (cancelled) return;
        const clampedIdx = Math.min(targetIdx, Math.max(0, fetched.ayahs.length - 1));
        setDetail(fetched);
        setActiveAyahIndex(clampedIdx);
        setIsLoading(false);

        const activeAyah = fetched.ayahs[clampedIdx];
        if (activeAyah) {
          onSaveAyahProgress(
            fetched.surah.number,
            fetched.surah.englishName,
            fetched.surah.name,
            activeAyah.numberInSurah,
            fetched.surah.numberOfAyahs
          );
        }
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load this Surah. Please check your internet connection.'
        );
        setIsLoading(false);
      }
    }

    void loadSurah();
    return () => {
      cancelled = true;
    };
    // Intentionally excludes isPlaying so toggling play doesn't refetch Surah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahNumber, reciterId, playbackSessionId]);

  // Background-load Al-Wahidi Asbab al-Nuzul for the active Surah so verses with stories show badges
  useEffect(() => {
    let cancelled = false;
    setAsbabMap({});
    setTafsirSheet((prev) => (prev.open ? { ...prev, open: false } : prev));
    void fetchSurahAsbabAlNuzul(surahNumber).then((map) => {
      if (!cancelled) setAsbabMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [surahNumber]);

  const revelationOrder = useMemo(() => getSurahRevelationOrder(surahNumber), [surahNumber]);
  const seerahEra = useMemo(() => getSurahSeerahEra(surahNumber), [surahNumber]);
  const reciterInfo = useMemo(() => getReciterById(reciterId), [reciterId]);

  const activeAyah = detail ? detail.ayahs[activeAyahIndex] ?? null : null;

  // Pause Quran recitation cleanly if another audio reader (e.g. Sunnah Routine) starts
  useEffect(() => {
    if (externalPauseToken === 0) return;
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      shouldPlayNextLoadRef.current = false;
      audio.pause();
    }
  }, [externalPauseToken]);

  // Load current Ayah audio into <audio> (or seek smoothly within a full-Surah MP3),
  // preserve pitch & speed, and preload the next Ayah
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeAyah) return;

    usedFallbackRef.current = false;
    segmentEndedRef.current = false;
    setAudioError(null);
    setAyahTime(0);

    const startSec = activeAyah.audioStartSec ?? 0;
    const endSec = activeAyah.audioEndSec;
    setAyahDuration(endSec !== undefined ? Math.max(0.5, endSec - startSec) : 0);

    const rate = playbackRateRef.current;
    const isSameSurahFile =
      loadedAudioUrlRef.current === activeAyah.audioUrl && Boolean(audio.src);

    if (isSameSurahFile) {
      // Same full-Surah MP3 (e.g. MP3Quran): seek only if user jumped/replayed; keep sequential playback gapless
      if (Math.abs(audio.currentTime - startSec) > 0.5) {
        if (audio.readyState >= 1) {
          audio.currentTime = startSec;
        } else {
          pendingSeekSecRef.current = startSec;
        }
      }
      applyPlaybackSettings(audio, rate);
      if (shouldPlayNextLoadRef.current && audio.paused) {
        const p = audio.play();
        if (p) {
          p.then(() => applyPlaybackSettings(audio, playbackRateRef.current)).catch(() => {
            setIsPlaying(false);
            setIsBuffering(false);
          });
        }
      }
      return;
    }

    loadedAudioUrlRef.current = activeAyah.audioUrl;
    pendingSeekSecRef.current = startSec > 0 ? startSec : null;
    audio.defaultPlaybackRate = rate;
    audio.src = activeAyah.audioUrl;
    audio.load();
    applyPlaybackSettings(audio, rate);

    if (shouldPlayNextLoadRef.current) {
      setIsBuffering(true);
      const p = audio.play();
      if (p) {
        p.then(() => {
          applyPlaybackSettings(audio, playbackRateRef.current);
        }).catch(() => {
          setIsPlaying(false);
          setIsBuffering(false);
        });
      }
    }

    // Preload next Ayah audio in background for smooth transitions (only for per-ayah URLs)
    if (detail && activeAyahIndex + 1 < detail.ayahs.length) {
      const nextUrl = detail.ayahs[activeAyahIndex + 1].audioUrl;
      if (nextUrl !== activeAyah.audioUrl) {
        if (!preloadAudioRef.current) {
          preloadAudioRef.current = new Audio();
        }
        preloadAudioRef.current.preload = 'auto';
        preloadAudioRef.current.src = nextUrl;
      }
    }
  }, [activeAyah, detail, activeAyahIndex, applyPlaybackSettings]);

  // Apply playback speed & pitch preservation immediately when changed mid-ayah (without restarting)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    applyPlaybackSettings(audio, playbackRate);
  }, [playbackRate, applyPlaybackSettings]);

  // Auto-scroll active Ayah cleanly into view (skip when minimized in background mini-player)
  useEffect(() => {
    if (minimized || !autoScroll || !activeAyah) return;
    if (activeAyah.numberInSurah === 1) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = ayahElementsRef.current[activeAyah.numberInSurah];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeAyah, autoScroll, minimized]);

  // Emergency auto-save on tab hide / window close / unmount
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        persistCurrentAyah();
      }
    };
    const onPageHide = () => persistCurrentAyah();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      persistCurrentAyah();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [persistCurrentAyah]);

  const jumpToAyahIndex = useCallback(
    (nextIndex: number, startPlaying: boolean) => {
      const currentDetail = detailRef.current;
      if (!currentDetail) return;
      const clamped = Math.max(0, Math.min(currentDetail.ayahs.length - 1, nextIndex));
      resetRepeatForNewAyah(startPlaying);
      shouldPlayNextLoadRef.current = startPlaying;
      setActiveAyahIndex(clamped);

      const ayah = currentDetail.ayahs[clamped];
      if (ayah) {
        onSaveAyahProgress(
          currentDetail.surah.number,
          currentDetail.surah.englishName,
          currentDetail.surah.name,
          ayah.numberInSurah,
          currentDetail.surah.numberOfAyahs
        );
      }
    },
    [onSaveAyahProgress, resetRepeatForNewAyah]
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !activeAyah) return;
    if (repeatAfterMe.phase === 'your-turn') {
      markRepeatPausedByUser();
      shouldPlayNextLoadRef.current = false;
      setIsPlaying(false);
      return;
    }
    if (audio.paused || audio.ended) {
      shouldPlayNextLoadRef.current = true;
      markRepeatPlaying();
      void audio.play().catch(() => setIsPlaying(false));
    } else {
      shouldPlayNextLoadRef.current = false;
      audio.pause();
    }
  }, [activeAyah, repeatAfterMe.phase, markRepeatPausedByUser, markRepeatPlaying]);

  const replayCurrentAyah = useCallback(
    (silent = false) => {
      const audio = audioRef.current;
      if (!audio || !activeAyah) return;
      segmentEndedRef.current = false;
      audio.currentTime = activeAyah.audioStartSec ?? 0;
      setAyahTime(0);
      applyPlaybackSettings(audio, playbackRateRef.current);
      shouldPlayNextLoadRef.current = true;
      markRepeatPlaying();
      void audio
        .play()
        .then(() => applyPlaybackSettings(audio, playbackRateRef.current))
        .catch(() => setIsPlaying(false));
      if (!silent) {
        showToast(`Replaying Ayah ${activeAyah.numberInSurah}`);
      }
    },
    [activeAyah, applyPlaybackSettings, markRepeatPlaying, showToast]
  );

  const goPrevAyah = useCallback(() => {
    if (activeIndexRef.current > 0) {
      jumpToAyahIndex(activeIndexRef.current - 1, isPlaying);
    } else {
      replayCurrentAyah();
    }
  }, [jumpToAyahIndex, isPlaying, replayCurrentAyah]);

  const goNextAyah = useCallback(() => {
    const currentDetail = detailRef.current;
    if (!currentDetail) return;
    if (activeIndexRef.current + 1 < currentDetail.ayahs.length) {
      jumpToAyahIndex(activeIndexRef.current + 1, isPlaying);
    }
  }, [jumpToAyahIndex, isPlaying]);

  const advanceAfterAyahFinished = useCallback(() => {
    const currentDetail = detailRef.current;
    if (!currentDetail) return;
    const idx = activeIndexRef.current;
    const currentAyahNum = idx + 1;

    // Enforce A-B Ayah Loop (supports both single-ayah and multi-ayah ranges!)
    if (
      loop.active &&
      loop.startAyah !== null &&
      loop.endAyah !== null &&
      currentAyahNum >= loop.endAyah
    ) {
      const targetIndex = Math.max(0, loop.startAyah - 1);
      if (targetIndex === idx) {
        replayCurrentAyah(true);
      } else {
        jumpToAyahIndex(targetIndex, true);
      }
      return;
    }

    // Advance to next Ayah in Surah
    if (idx + 1 < currentDetail.ayahs.length) {
      jumpToAyahIndex(idx + 1, true);
      return;
    }

    // Surah finished! Mark complete and auto-advance to next Surah
    setIsPlaying(false);
    onSurahCompleted(currentDetail.surah.number);

    if (currentDetail.surah.number < 114) {
      showToast(`Completed ${currentDetail.surah.englishName}. Advancing to next Surah...`);
      onNavigateSurah(currentDetail.surah.number + 1, true);
    } else {
      showToast('MashaAllah! You have completed Surah An-Naas.');
    }
  }, [loop, jumpToAyahIndex, onNavigateSurah, onSurahCompleted, replayCurrentAyah, showToast]);

  const handleAudioEnded = () => {
    const currentDetail = detailRef.current;
    if (!currentDetail) return;
    const finishedAyah = currentDetail.ayahs[activeIndexRef.current];
    const letters = finishedAyah ? countArabicLetters(finishedAyah.arabicText) : 0;

    // Credit authentic Arabic letter Hasanat (10 per letter) for the completed Ayah
    if (letters > 0) {
      onAyahRecited(letters);
      setSessionHasanat((prev) => prev + letters * HASANAT_PER_LETTER);
    }

    const dur =
      finishedAyah?.audioStartSec !== undefined && finishedAyah.audioEndSec !== undefined
        ? Math.max(0.5, finishedAyah.audioEndSec - finishedAyah.audioStartSec)
        : (audioRef.current?.duration ?? ayahDuration);

    let replayed = false;
    const handled = repeatAfterMe.handleAyahEnded(dur, playbackRateRef.current, {
      replayCurrentAyah: () => {
        replayed = true;
        replayCurrentAyah(true);
      },
      advanceNextAyah: advanceAfterAyahFinished,
      onLearnerTurnCompleted: () => {
        if (letters > 0) {
          onAyahRecited(letters);
          setSessionHasanat((prev) => prev + letters * HASANAT_PER_LETTER);
        }
      },
    });

    if (!handled) {
      advanceAfterAyahFinished();
    } else {
      if (!replayed && audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
      setIsPlaying(false);
    }
  };

  const handleAudioError = () => {
    const audio = audioRef.current;
    if (!audio || !activeAyah) return;
    if (!usedFallbackRef.current && activeAyah.audioFallbacks.length > 0) {
      usedFallbackRef.current = true;
      const rate = playbackRateRef.current;
      audio.defaultPlaybackRate = rate;
      audio.src = activeAyah.audioFallbacks[0];
      audio.load();
      applyPlaybackSettings(audio, rate);
      if (shouldPlayNextLoadRef.current) {
        void audio
          .play()
          .then(() => applyPlaybackSettings(audio, playbackRateRef.current))
          .catch(() => setIsPlaying(false));
      }
      return;
    }
    setIsPlaying(false);
    setIsBuffering(false);
    setAudioError('Could not stream audio for this ayah. Try another reciter or check your connection.');
  };

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = !audio.muted;
    audio.muted = next;
    setIsMuted(next);
    showToast(next ? 'Muted' : 'Unmuted');
  }, [showToast]);

  const handleVolumeChange = (nextVal: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = nextVal;
    setVolume(nextVal);
    if (nextVal === 0) {
      audio.muted = true;
      setIsMuted(true);
    } else if (audio.muted) {
      audio.muted = false;
      setIsMuted(false);
    }
  };

  // A-B Ayah Loop controls
  const markLoopA = useCallback(() => {
    const num = activeIndexRef.current + 1;
    setLoop((prev) => {
      if (prev.endAyah !== null && prev.endAyah >= num) {
        return { startAyah: num, endAyah: prev.endAyah, active: true };
      }
      return { startAyah: num, endAyah: null, active: false };
    });
    showToast(`Loop start A set to Ayah ${num}`);
  }, [showToast]);

  const markLoopB = useCallback(() => {
    const num = activeIndexRef.current + 1;
    setLoop((prev) => {
      const start = prev.startAyah !== null && prev.startAyah <= num ? prev.startAyah : num;
      showToast(
        start === num ? `Looping Ayah ${num}` : `Looping Ayahs ${start}–${num}`
      );
      return { startAyah: start, endAyah: num, active: true };
    });
  }, [showToast]);

  const clearLoop = useCallback(() => {
    setLoop((prev) => {
      if (prev.startAyah === null && prev.endAyah === null && !prev.active) return prev;
      showToast('A-B Ayah Loop cleared');
      return { startAyah: null, endAyah: null, active: false };
    });
  }, [showToast]);

  // Global keyboard shortcuts for Built-In Quran Player (disabled while minimized)
  useEffect(() => {
    if (minimized) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === '?') {
        event.preventDefault();
        onToggleShortcutsModal();
        return;
      }

      if (!detail) return;

      switch (event.code) {
        case 'Space':
          event.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
          event.preventDefault();
          goPrevAyah();
          break;
        case 'ArrowRight':
          event.preventDefault();
          goNextAyah();
          break;
        case 'KeyR':
        case 'KeyJ':
          event.preventDefault();
          replayCurrentAyah();
          break;
        case 'KeyM':
          event.preventDefault();
          toggleMute();
          break;
        case 'KeyA':
        case 'BracketLeft':
          event.preventDefault();
          markLoopA();
          break;
        case 'KeyB':
        case 'BracketRight':
          event.preventDefault();
          markLoopB();
          break;
        case 'Escape':
          clearLoop();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    detail,
    togglePlay,
    goPrevAyah,
    goNextAyah,
    replayCurrentAyah,
    toggleMute,
    markLoopA,
    markLoopB,
    clearLoop,
    onToggleShortcutsModal,
    minimized,
  ]);

  // Native OS lock-screen & headphone controls via Media Session API
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !detail || !activeAyah) {
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${detail.surah.englishName} · Ayah ${activeAyah.numberInSurah}/${detail.surah.numberOfAyahs}`,
        artist: reciterInfo.englishName,
        album: 'Quran Read-Along',
        artwork: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => {
        const audio = audioRef.current;
        if (audio && audio.paused) {
          shouldPlayNextLoadRef.current = true;
          void audio.play().catch(() => setIsPlaying(false));
        }
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        shouldPlayNextLoadRef.current = false;
        audioRef.current?.pause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => goPrevAyah());
      navigator.mediaSession.setActionHandler('nexttrack', () => goNextAyah());
    } catch {
      // Ignore browsers with partial MediaSession support
    }
  }, [detail, activeAyah, reciterInfo.englishName, isPlaying, goPrevAyah, goNextAyah]);

  const surahProgressPercent = useMemo(() => {
    if (!detail || detail.ayahs.length === 0) return 0;
    return Math.round(((activeAyahIndex + 1) / detail.ayahs.length) * 100);
  }, [detail, activeAyahIndex]);

  const ayahPercent =
    ayahDuration > 0 ? Math.min(100, (ayahTime / ayahDuration) * 100) : 0;

  const handleBackFromFullReader = () => {
    persistCurrentAyah();
    if (isPlaying || ayahTime > 0) {
      onBackHome();
    } else if (onClosePlayer) {
      onClosePlayer();
    } else {
      onBackHome();
    }
  };

  const handleDismissMiniPlayer = () => {
    persistCurrentAyah();
    shouldPlayNextLoadRef.current = false;
    if (audioRef.current) {
      audioRef.current.pause();
    }
    onClosePlayer?.();
  };

  return (
    <>
      {/* Persistent synced HTML5 audio element — stays mounted across Full & Mini-Player views */}
      <audio
        ref={audioRef}
        preload="auto"
        onPlay={(e) => {
          applyPlaybackSettings(e.currentTarget, playbackRateRef.current);
          repeatAfterMe.markPlaying();
          setIsPlaying(true);
          setIsBuffering(false);
        }}
        onPause={() => {
          setIsPlaying(false);
          persistCurrentAyah();
        }}
        onWaiting={() => setIsBuffering(true)}
        onCanPlay={(e) => {
          applyPlaybackSettings(e.currentTarget, playbackRateRef.current);
          setIsBuffering(false);
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (activeAyah?.audioStartSec !== undefined && activeAyah.audioEndSec !== undefined) {
            const startSec = activeAyah.audioStartSec;
            const endSec = activeAyah.audioEndSec;
            setAyahTime(Math.max(0, el.currentTime - startSec));
            setAyahDuration(Math.max(0.5, endSec - startSec));
            if (!el.paused && !segmentEndedRef.current && el.currentTime >= endSec - 0.08) {
              segmentEndedRef.current = true;
              handleAudioEnded();
            }
          } else {
            setAyahTime(el.currentTime);
            if (Number.isFinite(el.duration)) setAyahDuration(el.duration);
          }
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          applyPlaybackSettings(el, playbackRateRef.current);
          if (pendingSeekSecRef.current !== null) {
            el.currentTime = pendingSeekSecRef.current;
            pendingSeekSecRef.current = null;
          }
          if (activeAyah?.audioStartSec !== undefined && activeAyah.audioEndSec !== undefined) {
            setAyahDuration(Math.max(0.5, activeAyah.audioEndSec - activeAyah.audioStartSec));
          } else if (Number.isFinite(el.duration)) {
            setAyahDuration(el.duration);
          }
        }}
        onEnded={handleAudioEnded}
        onError={handleAudioError}
      />

      {minimized ? (
        detail ? (
          <aside className="quran-mini-player" aria-label="Background Quran Audio Player">
            <div className="mini-player-progress" aria-hidden="true">
              <div
                className="mini-player-progress-fill"
                style={{ width: `${surahProgressPercent}%` }}
              />
            </div>

            <div className="mini-player-inner">
              <button
                type="button"
                className="mini-player-info"
                onClick={onExpandPlayer}
                title="Open full Surah Mushaf view"
              >
                <span
                  className={`mini-player-eq ${isPlaying ? 'mini-player-eq-active' : ''}`}
                  aria-hidden="true"
                >
                  <span />
                  <span />
                  <span />
                </span>
                <span className="mini-player-text">
                  <span className="mini-player-title">
                    {detail.surah.englishName} · Ayah {activeAyahIndex + 1}/
                    {detail.surah.numberOfAyahs}
                  </span>
                  <span className="mini-player-sub">
                    {reciterInfo.englishName}
                    {isBuffering ? ' · Buffering...' : isPlaying ? ' · Listening' : ' · Paused'}
                  </span>
                </span>
              </button>

              <div className="mini-player-controls">
                <button
                  type="button"
                  className="mini-ctrl-btn"
                  onClick={goPrevAyah}
                  aria-label="Previous Ayah"
                  title="Previous Ayah"
                >
                  <SkipBack size={16} />
                </button>
                <button
                  type="button"
                  className="mini-ctrl-play"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause recitation' : 'Play recitation'}
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? (
                    <Pause size={16} fill="currentColor" />
                  ) : (
                    <Play size={16} fill="currentColor" />
                  )}
                </button>
                <button
                  type="button"
                  className="mini-ctrl-btn"
                  onClick={goNextAyah}
                  aria-label="Next Ayah"
                  title="Next Ayah"
                >
                  <SkipForward size={16} />
                </button>
                <button
                  type="button"
                  className="mini-ctrl-btn mini-ctrl-expand"
                  onClick={onExpandPlayer}
                  aria-label="Open full Quran reader"
                  title="Open full Quran reader"
                >
                  <Maximize2 size={15} />
                </button>
                <button
                  type="button"
                  className="mini-ctrl-btn"
                  onClick={handleDismissMiniPlayer}
                  aria-label="Stop and close player"
                  title="Stop and close player"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          </aside>
        ) : null
      ) : (
        <section className="quran-player-shell" aria-label="Quran Read-Along Reader">
      {/* Top Reader Toolbar */}
      <div className="player-topbar">
        <div className="player-topbar-left">
          <button
            type="button"
            className="btn-ghost btn-sm player-back-btn"
            onClick={handleBackFromFullReader}
          >
            <ChevronLeft size={16} />
            <span>Surahs</span>
          </button>

          {detail && (
            <>
              <div className="player-title-group">
                <div className="player-title-line">
                  <h2 className="player-surah-title">
                    {detail.surah.englishName}
                    <span className="player-surah-meaning">
                      {' '}
                      — {detail.surah.englishNameTranslation}
                    </span>
                  </h2>
                  <span className="surah-badge">
                    Surah {detail.surah.number}
                  </span>
                  {isCompleted && (
                    <span className="completed-pill">
                      <CheckCircle2 size={12} /> Completed
                    </span>
                  )}
                </div>
                <div className="player-surah-meta">
                  <span className="track-counter">
                    Ayah {activeAyahIndex + 1} of {detail.surah.numberOfAyahs} ·{' '}
                    {surahProgressPercent}%
                  </span>
                </div>
              </div>

              <span className="player-surah-arabic-badge" dir="rtl" lang="ar">
                {detail.surah.name}
              </span>
            </>
          )}
        </div>

        <div className="player-topbar-right">
          {sessionHasanat > 0 && (
            <span
              className="night-hasanat-pill"
              title="Hasanat earned in this reading session (10 per Arabic letter)"
            >
              <Sparkles size={12} />
              <span>+{formatHasanat(sessionHasanat)}</span>
            </span>
          )}
          {wakeLock.active && (
            <span
              className="status-pill status-pill-awake"
              title="Screen Wake Lock active during recitation"
            >
              <Sun size={13} />
              <span>Screen Awake</span>
            </span>
          )}

          {/* Arabic calligraphy font switcher */}
          <Select
            value={arabicFont}
            onValueChange={(v) => onArabicFontChange(v as ArabicFontId)}
          >
            <SelectTrigger
              size="sm"
              className="w-[148px] bg-secondary border-border text-foreground font-semibold"
              aria-label="Arabic Calligraphy Font"
            >
              <SelectValue placeholder="Arabic Font" />
            </SelectTrigger>
            <SelectContent align="end">
              {ARABIC_FONT_OPTIONS.map((font) => (
                <SelectItem key={font.id} value={font.id}>
                  <span className="flex items-center justify-between gap-3">
                    <span>{font.label}</span>
                    <span
                      style={{ fontFamily: font.cssFamily }}
                      className="font-arabic-sample text-sm text-muted-foreground"
                      dir="rtl"
                      lang="ar"
                    >
                      {font.arabicSample}
                    </span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Font size switcher */}
          <div className="segmented-control" role="group" aria-label="Arabic text size">
            <span className="control-prefix-icon" title="Arabic script size">
              <Type size={13} />
            </span>
            {FONT_SIZES.map((f) => (
              <button
                key={f.key}
                type="button"
                className={`seg-btn ${arabicFontSize === f.key ? 'seg-btn-active' : ''}`}
                onClick={() => onFontSizeChange(f.key)}
                aria-pressed={arabicFontSize === f.key}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Repeat After Me (Talqin) Learning Mode toggle */}
          <button
            type="button"
            className={`btn-sm ${repeatAfterMe.enabled ? 'btn-talqin-active' : 'btn-secondary'}`}
            onClick={repeatAfterMe.toggleEnabled}
            title="Repeat After Me learning mode: 0.75x speed, 2× per ayah with Your Turn pause"
            aria-pressed={repeatAfterMe.enabled}
          >
            <Mic size={15} />
            <span>
              Repeat<span className="repeat-word-extra"> After Me</span>
            </span>
          </button>

          {/* Transliteration toggle */}
          <button
            type="button"
            className={`btn-sm ${showTransliteration ? 'btn-primary' : 'btn-secondary'}`}
            onClick={onToggleTransliteration}
            title="Toggle phonetic Latin transliteration"
            aria-pressed={showTransliteration}
          >
            <BookA size={15} />
            <span>Transliteration</span>
          </button>

          {/* Translation toggle */}
          <button
            type="button"
            className={`btn-sm ${showTranslation ? 'btn-primary' : 'btn-secondary'}`}
            onClick={onToggleTranslation}
            title="Toggle Sahih International English translation"
            aria-pressed={showTranslation}
          >
            <Languages size={15} />
            <span>Translation</span>
          </button>

          <button
            type="button"
            className="btn-icon"
            onClick={onToggleShortcutsModal}
            title="Keyboard Shortcuts (?)"
            aria-label="Keyboard Shortcuts"
          >
            <Keyboard size={17} />
          </button>

          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={onToggleSurahDrawer}
          >
            <ListVideo size={15} />
            <span>Index</span>
          </button>
        </div>
      </div>

      {/* Surah Progress Strip */}
      <div className="reader-progress-strip">
        <div
          className="reader-progress-strip-fill"
          style={{ width: `${surahProgressPercent}%` }}
        />
      </div>

      {/* Repeat After Me Learning Strip */}
      <RepeatAfterMeBar
        enabled={repeatAfterMe.enabled}
        phase={repeatAfterMe.phase}
        currentRep={repeatAfterMe.currentRep}
        repeatsPerAyah={repeatAfterMe.repeatsPerAyah}
        pauseMode={repeatAfterMe.pauseMode}
        turnRemainingMs={repeatAfterMe.turnRemainingMs}
        turnTotalMs={repeatAfterMe.turnTotalMs}
        reciterId={reciterId}
        onChangeRepeats={repeatAfterMe.setRepeatsPerAyah}
        onChangePauseMode={repeatAfterMe.setPauseMode}
        onSkipTurn={repeatAfterMe.skipYourTurn}
        onHearAgain={repeatAfterMe.hearAgainNow}
        onSwitchToTeacherReciter={() => {
          onReciterChange('ar.husary');
          showToast('Switched to Al-Husary (Teacher pace)');
        }}
      />

      {toast && (
        <div className="reader-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {/* Main Mushaf Reading Stage */}
      <div className="mushaf-stage">
        {isLoading ? (
          <div className="mushaf-loading">
            <div className="spinner" />
            <span>Loading Surah {surahNumber} script & reciter audio...</span>
          </div>
        ) : loadError || !detail ? (
          <div className="mushaf-loading">
            <div className="inline-alert" role="alert">
              <AlertCircle size={16} />
              <span>{loadError ?? 'Could not load Surah.'}</span>
            </div>
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => onNavigateSurah(surahNumber, false)}
            >
              <RefreshCw size={14} />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <div className="mushaf-container">
            {/* Ornate Surah Banner */}
            <header className="mushaf-surah-banner">
              <div className="mushaf-surah-arabic" dir="rtl" lang="ar">
                {detail.surah.name}
              </div>
              <div className="mushaf-surah-meta">
                <span>{detail.surah.englishName}</span>
                <span>·</span>
                <span>{detail.surah.revelationType}</span>
                <span>·</span>
                <span>{detail.surah.numberOfAyahs} Ayahs</span>
              </div>
              <button
                type="button"
                className="surah-seerah-trigger"
                onClick={() =>
                  setTafsirSheet({ open: true, tab: 'seerah', ayahIndex: null })
                }
              >
                <Compass size={13} />
                <span>
                  Revealed #{revelationOrder} of 114 · {seerahEra.shortLabel} ({seerahEra.yearsLabel})
                </span>
                <span className="surah-seerah-cta">
                  <History size={12} /> Life of Prophet ﷺ & Story →
                </span>
              </button>
              {detail.hasBismillahHeader && (
                <div className="mushaf-bismillah" dir="rtl" lang="ar">
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </div>
              )}
            </header>

            {audioError && (
              <div className="inline-alert" role="alert" style={{ marginBottom: 16 }}>
                <AlertCircle size={16} />
                <span>{audioError}</span>
              </div>
            )}

            {/* Ayah List */}
            <div className={`ayah-list ayah-font-${arabicFontSize}`}>
              {detail.ayahs.map((ayah, idx) => {
                const isActive = idx === activeAyahIndex;
                const isInLoop =
                  loop.active &&
                  loop.startAyah !== null &&
                  loop.endAyah !== null &&
                  ayah.numberInSurah >= loop.startAyah &&
                  ayah.numberInSurah <= loop.endAyah;

                return (
                  <div
                    key={ayah.number}
                    ref={(el) => {
                      ayahElementsRef.current[ayah.numberInSurah] = el;
                    }}
                    className={`ayah-card ${isActive ? 'ayah-card-active' : ''} ${
                      isActive && repeatAfterMe.phase === 'your-turn' ? 'ayah-card-your-turn' : ''
                    } ${isInLoop ? 'ayah-card-looped' : ''}`}
                    onClick={() => jumpToAyahIndex(idx, true)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        jumpToAyahIndex(idx, true);
                      }
                    }}
                    aria-current={isActive ? 'true' : undefined}
                  >
                    <div className="ayah-card-header">
                      <span className="ayah-key-badge">
                        {detail.surah.number}:{ayah.numberInSurah}
                      </span>
                      <div className="ayah-card-tags">
                        {asbabMap[ayah.numberInSurah] && (
                          <button
                            type="button"
                            className="ayah-asbab-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTafsirSheet({ open: true, tab: 'asbab', ayahIndex: idx });
                            }}
                            title="Read why this verse was revealed (Asbab al-Nuzul)"
                          >
                            <ScrollText size={11} />
                            <span>Why Revealed</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="ayah-tafsir-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTafsirSheet({ open: true, tab: 'tafsir', ayahIndex: idx });
                          }}
                          title="Read Tafsir & Seerah Context for this verse"
                        >
                          <BookOpenText size={11} />
                          <span>Tafsir</span>
                        </button>
                        {isInLoop && (
                          <span className="ayah-loop-tag">
                            <Repeat size={11} /> Loop
                          </span>
                        )}
                        {isActive && (
                          <span
                            className={
                              repeatAfterMe.phase === 'your-turn' ? 'pill-your-turn' : 'pill-playing'
                            }
                          >
                            {repeatAfterMe.phase === 'your-turn'
                              ? `Your Turn (${repeatAfterMe.currentRep}/${repeatAfterMe.repeatsPerAyah})`
                              : isPlaying
                                ? repeatAfterMe.enabled
                                  ? `Listen (${repeatAfterMe.currentRep}/${repeatAfterMe.repeatsPerAyah})`
                                  : 'Reciting'
                                : 'Current'}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="ayah-arabic" dir="rtl" lang="ar">
                      {ayah.arabicText}{' '}
                      <span className="ayah-ornament-num" aria-hidden="true">
                        ﴿{toArabicIndicDigits(ayah.numberInSurah)}﴾
                      </span>
                    </p>

                    {showTransliteration && ayah.transliterationText && (
                      <p className="ayah-transliteration">{ayah.transliterationText}</p>
                    )}

                    {showTranslation && ayah.translationText && (
                      <p
                        className={`ayah-translation ${
                          !showTransliteration || !ayah.transliterationText
                            ? 'ayah-translation-standalone'
                            : ''
                        }`}
                      >
                        {ayah.translationText}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Bottom Surah Navigation */}
            <div className="mushaf-bottom-nav">
              <button
                type="button"
                className="btn-secondary"
                disabled={detail.surah.number <= 1}
                onClick={() => onNavigateSurah(detail.surah.number - 1, false)}
              >
                <ChevronLeft size={16} />
                <span>Previous Surah</span>
              </button>

              <button
                type="button"
                className="btn-primary"
                disabled={detail.surah.number >= 114}
                onClick={() => onNavigateSurah(detail.surah.number + 1, false)}
              >
                <span>Next Surah</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Sticky Study Controls Dock */}
      <div className="quran-controls-dock">
        {/* Per-Ayah audio scrubber */}
        <div className="timeline-row">
          <span className="time-label">{formatTime(ayahTime)}</span>
          <div className="scrubber-wrap">
            <div className="scrubber-track">
              <div className="scrubber-fill" style={{ width: `${ayahPercent}%` }} />
            </div>
            <input
              type="range"
              className="scrubber-input"
              aria-label="Seek within current ayah"
              min={0}
              max={ayahDuration || 100}
              step={0.1}
              value={Math.min(ayahTime, ayahDuration || 100)}
              onChange={(e) => {
                const v = Number(e.target.value);
                setAyahTime(v);
                if (audioRef.current) audioRef.current.currentTime = v;
              }}
            />
          </div>
          <span className="time-label time-label-right">{formatTime(ayahDuration)}</span>
        </div>

        <div className="controls-bar">
          {/* Transport + Replay Ayah */}
          <div className="controls-group">
            <button
              type="button"
              className="btn-icon"
              onClick={goPrevAyah}
              disabled={!detail || activeAyahIndex === 0}
              title="Previous Ayah (←)"
              aria-label="Previous Ayah"
            >
              <SkipBack size={18} />
            </button>

            <button
              type="button"
              className="btn-play-toggle"
              onClick={togglePlay}
              disabled={!activeAyah}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isBuffering ? (
                <span className="mini-spinner" aria-label="Buffering" />
              ) : isPlaying ? (
                <Pause size={20} fill="currentColor" />
              ) : (
                <Play size={20} fill="currentColor" />
              )}
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={goNextAyah}
              disabled={!detail || activeAyahIndex >= detail.ayahs.length - 1}
              title="Next Ayah (→)"
              aria-label="Next Ayah"
            >
              <SkipForward size={18} />
            </button>

            <button
              type="button"
              className="btn-rewind"
              onClick={() => replayCurrentAyah()}
              disabled={!activeAyah}
              title="Replay current Ayah from start (R)"
            >
              <RotateCcw size={14} />
              <span>
                Replay<span className="replay-word-extra"> Ayah</span>
              </span>
            </button>
          </div>

          {/* Reciter + Speed + A-B Ayah Loop */}
          <div className="controls-group controls-study">
            <div className="reciter-control-wrap flex items-center gap-1.5" title="Switch Reciter">
              <ReciterCombobox
                value={reciterId}
                onValueChange={(value) => {
                  onReciterChange(value);
                  showToast('Switched reciter');
                }}
                size="sm"
                preferredSide="top"
                align="start"
                showHeadphonesIcon
                className="w-[190px] bg-secondary border-border text-foreground font-semibold"
                ariaLabel="Switch Reciter"
                placeholder="Reciter"
              />
            </div>

            <div className="segmented-control" role="group" aria-label="Playback speed">
              <span className="control-prefix-icon" title="Pitch-preserved speed">
                <Gauge size={14} />
              </span>
              {ALLOWED_SPEEDS.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  className={`seg-btn ${playbackRate === speed ? 'seg-btn-active' : ''}`}
                  onClick={() => {
                    onPlaybackRateChange(speed);
                    showToast(`Speed ${speed}x`);
                  }}
                  aria-pressed={playbackRate === speed}
                >
                  {speed}x
                </button>
              ))}
            </div>

            <div
              className={`ab-loop-group ${loop.active ? 'ab-loop-active' : ''}`}
              role="group"
              aria-label="A-B Ayah Loop"
            >
              <span className="control-prefix-icon" title="A-B Ayah Loop">
                <Repeat size={14} />
              </span>
              <button
                type="button"
                className={`ab-btn ${loop.startAyah !== null ? 'ab-btn-set' : ''}`}
                onClick={markLoopA}
                title="Set Loop Start Ayah (A)"
              >
                {loop.startAyah !== null ? `A:${loop.startAyah}` : 'Set A'}
              </button>
              <button
                type="button"
                className={`ab-btn ${loop.endAyah !== null ? 'ab-btn-set' : ''}`}
                onClick={markLoopB}
                title="Set Loop End Ayah (B)"
              >
                {loop.endAyah !== null ? `B:${loop.endAyah}` : 'Set B'}
              </button>
              {(loop.startAyah !== null || loop.endAyah !== null) && (
                <button
                  type="button"
                  className="ab-clear-btn"
                  onClick={clearLoop}
                  title="Clear A-B Loop (Esc)"
                  aria-label="Clear A-B Loop"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Auto-Scroll & Volume */}
          <div className="controls-group controls-right">
            <button
              type="button"
              className={`seg-btn ${autoScroll ? 'seg-btn-active' : ''}`}
              onClick={() => setAutoScroll((v) => !v)}
              title="Automatically scroll active ayah into view"
            >
              Auto-Scroll
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={toggleMute}
              title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <input
              type="range"
              className="volume-slider"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
            />
          </div>
        </div>
      </div>

      {/* Verse Tafsir, Why Revealed (Asbab al-Nuzul) & Life of the Prophet ﷺ Sheet */}
      {detail && (
        <TafsirContextSheet
          open={tafsirSheet.open}
          initialTab={tafsirSheet.tab}
          surahNumber={detail.surah.number}
          surahEnglishName={detail.surah.englishName}
          surahArabicName={detail.surah.name}
          ayah={
            tafsirSheet.ayahIndex !== null
              ? detail.ayahs[tafsirSheet.ayahIndex] ?? null
              : null
          }
          asbabMap={asbabMap}
          hasPrevAyah={tafsirSheet.ayahIndex !== null && tafsirSheet.ayahIndex > 0}
          hasNextAyah={
            tafsirSheet.ayahIndex !== null &&
            tafsirSheet.ayahIndex < detail.ayahs.length - 1
          }
          onPrevAyah={() =>
            setTafsirSheet((prev) => ({
              ...prev,
              ayahIndex: prev.ayahIndex !== null ? Math.max(0, prev.ayahIndex - 1) : null,
            }))
          }
          onNextAyah={() =>
            setTafsirSheet((prev) => ({
              ...prev,
              ayahIndex:
                prev.ayahIndex !== null
                  ? Math.min(detail.ayahs.length - 1, prev.ayahIndex + 1)
                  : null,
            }))
          }
          onClose={() => setTafsirSheet((prev) => ({ ...prev, open: false }))}
        />
      )}
        </section>
      )}
    </>
  );
};
