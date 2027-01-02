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
  Languages,
  Mic,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ScrollText,
  SkipBack,
  SkipForward,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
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
  NIGHT_SUNNAH_ITEMS,
  type NightSunnahId,
} from '../data/nightSunnah';
import {
  getSurahRevelationOrder,
  getSurahSeerahEra,
} from '../data/seerahTimeline';
import { useRepeatAfterMe } from '../hooks/useRepeatAfterMe';
import { useWakeLock } from '../hooks/useWakeLock';
import { NightSunnahCelebrationModal } from './NightSunnahCelebrationModal';
import { ReciterCombobox } from './ReciterCombobox';
import { RepeatAfterMeBar } from './RepeatAfterMeBar';
import { TafsirContextSheet, type TafsirSheetTab } from './TafsirContextSheet';
import {
  fetchSurahDetail,
  toArabicIndicDigits,
} from '../services/quranApi';
import { fetchSurahAsbabAlNuzul } from '../services/tafsirApi';
import { ALLOWED_SPEEDS } from '../storage/progressStore';
import type { PlaybackSpeed } from '../types';
import type { QuranAyah, QuranReadingProgress } from '../types/quran';
import { formatTime } from '../utils/format';
import { countArabicLetters, formatHasanat, HASANAT_PER_LETTER } from '../utils/hasanat';

interface NightSunnahReaderProps {
  initialItemId: NightSunnahId;
  completedIds: NightSunnahId[];
  requiredNightIds: NightSunnahId[];
  nightStreak: number;
  todayHasanat: number;
  repeatsById: Partial<Record<NightSunnahId, number>>;
  reciterId: string;
  playbackRate: PlaybackSpeed;
  showTransliteration: boolean;
  showTranslation: boolean;
  arabicFontSize: QuranReadingProgress['arabicFontSize'];
  arabicFont: ArabicFontId;
  onReciterChange: (reciterId: string) => void;
  onPlaybackRateChange: (rate: PlaybackSpeed) => void;
  onToggleTransliteration: () => void;
  onToggleTranslation: () => void;
  onArabicFontChange: (font: ArabicFontId) => void;
  onAyahCompleted: (letters: number) => void;
  onNightItemProgress: (itemId: NightSunnahId, incrementRepeat: boolean) => void;
  onBackDashboard: () => void;
}

export const NightSunnahReader: React.FC<NightSunnahReaderProps> = ({
  initialItemId,
  completedIds,
  requiredNightIds,
  nightStreak,
  todayHasanat,
  repeatsById,
  reciterId,
  playbackRate,
  showTransliteration,
  showTranslation,
  arabicFontSize,
  arabicFont,
  onReciterChange,
  onPlaybackRateChange,
  onToggleTransliteration,
  onToggleTranslation,
  onArabicFontChange,
  onAyahCompleted,
  onNightItemProgress,
  onBackDashboard,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ayahRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const [activeItemIndex, setActiveItemIndex] = useState<number>(() => {
    const idx = NIGHT_SUNNAH_ITEMS.findIndex((i) => i.id === initialItemId);
    return idx >= 0 ? idx : 0;
  });

  const activeItem = NIGHT_SUNNAH_ITEMS[activeItemIndex];
  const [ayahs, setAyahs] = useState<QuranAyah[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeAyahIndex, setActiveAyahIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [ayahTime, setAyahTime] = useState(0);
  const [ayahDuration, setAyahDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [sessionHasanat, setSessionHasanat] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<{
    open: boolean;
    completedCount: number;
    totalRequired: number;
  } | null>(null);
  const [asbabMap, setAsbabMap] = useState<Record<number, string>>({});
  const [tafsirSheet, setTafsirSheet] = useState<{
    open: boolean;
    tab: TafsirSheetTab;
    ayahIndex: number | null;
  }>({ open: false, tab: 'tafsir', ayahIndex: null });

  const shouldAutoPlayRef = useRef(false);
  const usedFallbackRef = useRef(false);
  const loadedAudioUrlRef = useRef<string>('');
  const pendingSeekSecRef = useRef<number | null>(null);
  const segmentEndedRef = useRef<boolean>(false);
  const toastTimerRef = useRef<number | null>(null);
  const playbackRateRef = useRef<PlaybackSpeed>(playbackRate);
  playbackRateRef.current = playbackRate;

  const applyPlaybackSettings = useCallback((audio: HTMLAudioElement, rate: PlaybackSpeed) => {
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
    audio.preservesPitch = true;
    audio.mozPreservesPitch = true;
    audio.webkitPreservesPitch = true;
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  const repeatAfterMe = useRepeatAfterMe({
    currentPlaybackRate: playbackRate,
    onPlaybackRateChange,
    onToast: showToast,
  });

  const wakeLock = useWakeLock(isPlaying || repeatAfterMe.phase === 'your-turn');

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Load exact verse slice for the active Night Sunnah item
  useEffect(() => {
    let cancelled = false;
    repeatAfterMe.resetForNewAyah(false);
    setIsLoading(true);
    setLoadError(null);
    setActiveAyahIndex(0);

    async function loadSlice() {
      try {
        const full = await fetchSurahDetail(activeItem.surahNumber, reciterId);
        if (cancelled) return;
        const sliced = full.ayahs.filter(
          (a) =>
            a.numberInSurah >= activeItem.startAyah &&
            a.numberInSurah <= activeItem.endAyah
        );
        setAyahs(sliced);
        setIsLoading(false);
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load Night Sunnah verses. Check your internet connection.'
        );
        setIsLoading(false);
      }
    }

    void loadSlice();
    return () => {
      cancelled = true;
    };
  }, [activeItem, reciterId]);

  // Background-load Asbab al-Nuzul for the current Night Sunnah Surah
  useEffect(() => {
    let cancelled = false;
    setAsbabMap({});
    setTafsirSheet((prev) => (prev.open ? { ...prev, open: false } : prev));
    void fetchSurahAsbabAlNuzul(activeItem.surahNumber).then((map) => {
      if (!cancelled) setAsbabMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [activeItem.surahNumber]);

  const revelationOrder = useMemo(
    () => getSurahRevelationOrder(activeItem.surahNumber),
    [activeItem.surahNumber]
  );
  const seerahEra = useMemo(
    () => getSurahSeerahEra(activeItem.surahNumber),
    [activeItem.surahNumber]
  );

  const activeAyah = ayahs[activeAyahIndex] ?? null;
  const currentRepeatsDone = repeatsById[activeItem.id] ?? 0;
  const isItemDone = completedIds.includes(activeItem.id);

  // Sync audio source (supports both per-ayah MP3s and full-Surah timestamped MP3s)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeAyah) return;
    usedFallbackRef.current = false;
    segmentEndedRef.current = false;
    setAyahTime(0);

    const startSec = activeAyah.audioStartSec ?? 0;
    const endSec = activeAyah.audioEndSec;
    setAyahDuration(endSec !== undefined ? Math.max(0.5, endSec - startSec) : 0);

    const rate = playbackRateRef.current;
    const isSameSurahFile =
      loadedAudioUrlRef.current === activeAyah.audioUrl && Boolean(audio.src);

    if (isSameSurahFile) {
      if (Math.abs(audio.currentTime - startSec) > 0.5) {
        if (audio.readyState >= 1) audio.currentTime = startSec;
        else pendingSeekSecRef.current = startSec;
      }
      applyPlaybackSettings(audio, rate);
      if (shouldAutoPlayRef.current && audio.paused) {
        void audio
          .play()
          .then(() => applyPlaybackSettings(audio, playbackRateRef.current))
          .catch(() => setIsPlaying(false));
      }
      return;
    }

    loadedAudioUrlRef.current = activeAyah.audioUrl;
    pendingSeekSecRef.current = startSec > 0 ? startSec : null;
    audio.defaultPlaybackRate = rate;
    audio.src = activeAyah.audioUrl;
    audio.load();
    applyPlaybackSettings(audio, rate);

    if (shouldAutoPlayRef.current) {
      void audio
        .play()
        .then(() => applyPlaybackSettings(audio, playbackRateRef.current))
        .catch(() => setIsPlaying(false));
    }
  }, [activeAyah, applyPlaybackSettings]);

  // Apply playback speed immediately when changed mid-ayah (without restarting)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    applyPlaybackSettings(audio, playbackRate);
  }, [playbackRate, applyPlaybackSettings]);

  useEffect(() => {
    if (!activeAyah) return;
    if (activeAyahIndex === 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = ayahRefs.current[activeAyah.numberInSurah];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeAyah, activeAyahIndex]);

  const replayCurrentAyah = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !activeAyah) return;
    segmentEndedRef.current = false;
    audio.currentTime = activeAyah.audioStartSec ?? 0;
    setAyahTime(0);
    applyPlaybackSettings(audio, playbackRateRef.current);
    shouldAutoPlayRef.current = true;
    repeatAfterMe.markPlaying();
    void audio
      .play()
      .then(() => applyPlaybackSettings(audio, playbackRateRef.current))
      .catch(() => setIsPlaying(false));
  }, [activeAyah, applyPlaybackSettings, repeatAfterMe]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !activeAyah) return;
    if (repeatAfterMe.phase === 'your-turn') {
      repeatAfterMe.markPausedByUser();
      shouldAutoPlayRef.current = false;
      setIsPlaying(false);
      return;
    }
    if (audio.paused || audio.ended) {
      shouldAutoPlayRef.current = true;
      repeatAfterMe.markPlaying();
      void audio.play().catch(() => setIsPlaying(false));
    } else {
      shouldAutoPlayRef.current = false;
      audio.pause();
    }
  };

  const maybeTriggerRoutineCelebration = useCallback(
    (justCompletedItemId: NightSunnahId, isLastItemInReader: boolean): boolean => {
      const wasGoalMetBefore = requiredNightIds.every((id) => completedIds.includes(id));
      const nextCompletedIds = completedIds.includes(justCompletedItemId)
        ? completedIds
        : [...completedIds, justCompletedItemId];
      const isGoalMetNow = requiredNightIds.every((id) => nextCompletedIds.includes(id));

      const justCompletedGoal = !wasGoalMetBefore && isGoalMetNow;
      if (justCompletedGoal || isLastItemInReader) {
        shouldAutoPlayRef.current = false;
        repeatAfterMe.resetForNewAyah(false);
        audioRef.current?.pause();
        setIsPlaying(false);

        const doneRequiredCount = requiredNightIds.filter((id) =>
          nextCompletedIds.includes(id)
        ).length;
        const totalDoneCount = isLastItemInReader && wasGoalMetBefore
          ? nextCompletedIds.length
          : doneRequiredCount;
        const totalTarget = isLastItemInReader && wasGoalMetBefore
          ? NIGHT_SUNNAH_ITEMS.length
          : requiredNightIds.length;

        setCelebration({
          open: true,
          completedCount: totalDoneCount,
          totalRequired: totalTarget,
        });
        return true;
      }
      return false;
    },
    [completedIds, repeatAfterMe, requiredNightIds]
  );

  const advanceAfterAyahFinished = () => {
    // Move to next Ayah within this Sunnah item
    if (activeAyahIndex + 1 < ayahs.length) {
      repeatAfterMe.resetForNewAyah(true);
      shouldAutoPlayRef.current = true;
      setActiveAyahIndex((i) => i + 1);
      return;
    }

    // Finished one full pass of this Night Sunnah item!
    const nextRepCount = Math.min(activeItem.recommendedRepeats, currentRepeatsDone + 1);
    onNightItemProgress(activeItem.id, true);

    if (nextRepCount < activeItem.recommendedRepeats) {
      // Automatically repeat for 3x Quls!
      showToast(
        `${activeItem.title}: ${nextRepCount}/${activeItem.recommendedRepeats}× completed — repeating`
      );
      repeatAfterMe.resetForNewAyah(true);
      shouldAutoPlayRef.current = true;
      setActiveAyahIndex(0);
      if (activeAyahIndex === 0) {
        replayCurrentAyah();
      }
      return;
    }

    // Item fully completed! Check if entire Night Sunnah routine is now complete
    const isLastInReader = activeItemIndex >= NIGHT_SUNNAH_ITEMS.length - 1;
    if (maybeTriggerRoutineCelebration(activeItem.id, isLastInReader)) {
      return;
    }

    showToast(`Completed ${activeItem.title}!`);
    if (activeItemIndex + 1 < NIGHT_SUNNAH_ITEMS.length) {
      shouldAutoPlayRef.current = true;
      setActiveItemIndex((i) => i + 1);
    } else {
      shouldAutoPlayRef.current = false;
      setIsPlaying(false);
    }
  };

  const handleAyahEnded = () => {
    if (!activeAyah) return;

    // Credit authentic Arabic letter Hasanat for the recited Ayah
    const letters = countArabicLetters(activeAyah.arabicText);
    if (letters > 0) {
      onAyahCompleted(letters);
      setSessionHasanat((prev) => prev + letters * HASANAT_PER_LETTER);
    }

    const dur = audioRef.current?.duration ?? ayahDuration;
    const handled = repeatAfterMe.handleAyahEnded(dur, playbackRateRef.current, {
      replayCurrentAyah,
      advanceNextAyah: advanceAfterAyahFinished,
      onLearnerTurnCompleted: () => {
        if (letters > 0) {
          onAyahCompleted(letters);
          setSessionHasanat((prev) => prev + letters * HASANAT_PER_LETTER);
        }
      },
    });

    if (!handled) {
      advanceAfterAyahFinished();
    } else {
      setIsPlaying(false);
    }
  };

  const handleManualCompletePass = () => {
    repeatAfterMe.resetForNewAyah(false);
    const passLetters = ayahs.reduce((sum, a) => sum + countArabicLetters(a.arabicText), 0);
    if (passLetters > 0) {
      onAyahCompleted(passLetters);
      setSessionHasanat((prev) => prev + passLetters * HASANAT_PER_LETTER);
    }
    const nextRep = Math.min(activeItem.recommendedRepeats, currentRepeatsDone + 1);
    onNightItemProgress(activeItem.id, true);
    if (nextRep < activeItem.recommendedRepeats) {
      showToast(`${activeItem.title}: ${nextRep}/${activeItem.recommendedRepeats}× recorded`);
    } else {
      const isLastInReader = activeItemIndex >= NIGHT_SUNNAH_ITEMS.length - 1;
      if (maybeTriggerRoutineCelebration(activeItem.id, isLastInReader)) {
        return;
      }
      showToast(`Completed ${activeItem.title}!`);
      if (activeItemIndex + 1 < NIGHT_SUNNAH_ITEMS.length) {
        shouldAutoPlayRef.current = false;
        setActiveItemIndex((i) => i + 1);
      }
    }
  };

  const itemPercent = useMemo(() => {
    if (ayahs.length === 0) return 0;
    return Math.round(((activeAyahIndex + 1) / ayahs.length) * 100);
  }, [ayahs.length, activeAyahIndex]);

  const ayahPercent =
    ayahDuration > 0 ? Math.min(100, (ayahTime / ayahDuration) * 100) : 0;

  return (
    <section className="quran-player-shell" aria-label="Before-Sleep Night Sunnah Reader">
      <audio
        ref={audioRef}
        preload="auto"
        onPlay={(e) => {
          applyPlaybackSettings(e.currentTarget, playbackRateRef.current);
          repeatAfterMe.markPlaying();
          setIsPlaying(true);
        }}
        onPause={() => setIsPlaying(false)}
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
        onCanPlay={(e) => {
          applyPlaybackSettings(e.currentTarget, playbackRateRef.current);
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
              el.pause();
              handleAyahEnded();
            }
          } else {
            setAyahTime(el.currentTime);
            if (Number.isFinite(el.duration)) {
              setAyahDuration(el.duration);
            }
          }
        }}
        onEnded={handleAyahEnded}
        onError={() => {
          const audio = audioRef.current;
          if (audio && activeAyah && !usedFallbackRef.current && activeAyah.audioFallbacks[0]) {
            usedFallbackRef.current = true;
            const rate = playbackRateRef.current;
            audio.defaultPlaybackRate = rate;
            audio.src = activeAyah.audioFallbacks[0];
            audio.load();
            applyPlaybackSettings(audio, rate);
            if (shouldAutoPlayRef.current) {
              void audio
                .play()
                .then(() => applyPlaybackSettings(audio, playbackRateRef.current))
                .catch(() => setIsPlaying(false));
            }
          } else {
            setIsPlaying(false);
          }
        }}
      />

      {/* Top Bar */}
      <div className="player-topbar">
        <div className="player-topbar-left">
          <button type="button" className="btn-ghost btn-sm" onClick={onBackDashboard}>
            <ChevronLeft size={16} />
            <span>Dashboard</span>
          </button>

          <div className="player-title-group">
            <div className="player-title-line">
              <h2 className="player-surah-title">{activeItem.title}</h2>
              <span className="surah-badge">{activeItem.referenceLabel}</span>
            </div>
            <div className="player-surah-meta">
              <span className="night-mode-pill">
                <Moon size={12} /> Night Sunnah {activeItemIndex + 1}/{NIGHT_SUNNAH_ITEMS.length}
              </span>
              {activeItem.recommendedRepeats > 1 && (
                <span className="night-repeat-pill">
                  Pass {Math.min(activeItem.recommendedRepeats, currentRepeatsDone + (isItemDone ? 0 : 1))}/
                  {activeItem.recommendedRepeats}×
                </span>
              )}
              {isItemDone && (
                <span className="completed-pill">
                  <CheckCircle2 size={12} /> Done Tonight
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="player-topbar-right">
          {sessionHasanat > 0 && (
            <span className="night-hasanat-pill">
              <Sparkles size={12} /> +{formatHasanat(sessionHasanat)} Hasanat
            </span>
          )}
          {wakeLock.active && (
            <span className="status-pill status-pill-awake">
              <Sun size={13} /> Screen Awake
            </span>
          )}
          <Select
            value={arabicFont}
            onValueChange={(v) => onArabicFontChange(v as ArabicFontId)}
          >
            <SelectTrigger
              size="sm"
              className="w-[144px] bg-secondary border-border text-foreground font-semibold"
              aria-label="Arabic Calligraphy Font"
            >
              <SelectValue placeholder="Arabic Font" />
            </SelectTrigger>
            <SelectContent align="end">
              {ARABIC_FONT_OPTIONS.map((font) => (
                <SelectItem key={font.id} value={font.id}>
                  {font.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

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

          <button
            type="button"
            className={`btn-sm ${showTransliteration ? 'btn-primary' : 'btn-secondary'}`}
            onClick={onToggleTransliteration}
          >
            <BookA size={15} />
            <span>Transliteration</span>
          </button>
          <button
            type="button"
            className={`btn-sm ${showTranslation ? 'btn-primary' : 'btn-secondary'}`}
            onClick={onToggleTranslation}
          >
            <Languages size={15} />
            <span>Translation</span>
          </button>
        </div>
      </div>

      {/* Night Sunnah Stepper Strip */}
      <div className="night-stepper">
        {NIGHT_SUNNAH_ITEMS.map((item, idx) => {
          const done = completedIds.includes(item.id);
          const active = idx === activeItemIndex;
          return (
            <button
              key={item.id}
              type="button"
              className={`night-step-pill ${active ? 'night-step-active' : ''} ${
                done ? 'night-step-done' : ''
              }`}
              onClick={() => {
                shouldAutoPlayRef.current = false;
                setActiveItemIndex(idx);
              }}
            >
              {done && <CheckCircle2 size={13} />}
              <span>{item.title.replace('Last Two Verses of ', 'Last 2 ').replace('Surah ', '')}</span>
            </button>
          );
        })}
      </div>

      <div className="reader-progress-strip">
        <div className="reader-progress-strip-fill" style={{ width: `${itemPercent}%` }} />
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

      {/* Mushaf Stage */}
      <div className="mushaf-stage">
        {isLoading ? (
          <div className="mushaf-loading">
            <div className="spinner" />
            <span>Loading {activeItem.title}...</span>
          </div>
        ) : loadError ? (
          <div className="mushaf-loading">
            <div className="inline-alert" role="alert">
              <AlertCircle size={16} />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => setActiveItemIndex((i) => i)}
            >
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        ) : (
          <div className="mushaf-container">
            <header className="mushaf-surah-banner">
              <div className="mushaf-surah-arabic" dir="rtl" lang="ar">
                {activeItem.arabicTitle}
              </div>
              <div className="mushaf-surah-meta">
                <span>{activeItem.title}</span>
                <span>·</span>
                <span>{activeItem.referenceLabel}</span>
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
                  Revealed #{revelationOrder} of 114 · {seerahEra.shortLabel}
                </span>
                <span className="surah-seerah-cta">
                  <History size={12} /> Life of Prophet ﷺ →
                </span>
              </button>
              <p className="night-banner-virtue">{activeItem.virtueNote}</p>
            </header>

            <div className={`ayah-list ayah-font-${arabicFontSize}`}>
              {ayahs.map((ayah, idx) => {
                const isActive = idx === activeAyahIndex;
                return (
                  <div
                    key={ayah.number}
                    ref={(el) => {
                      ayahRefs.current[ayah.numberInSurah] = el;
                    }}
                    className={`ayah-card ${isActive ? 'ayah-card-active' : ''} ${
                      isActive && repeatAfterMe.phase === 'your-turn' ? 'ayah-card-your-turn' : ''
                    }`}
                    onClick={() => {
                      repeatAfterMe.resetForNewAyah(true);
                      shouldAutoPlayRef.current = true;
                      setActiveAyahIndex(idx);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        repeatAfterMe.resetForNewAyah(true);
                        shouldAutoPlayRef.current = true;
                        setActiveAyahIndex(idx);
                      }
                    }}
                  >
                    <div className="ayah-card-header">
                      <span className="ayah-key-badge">
                        {activeItem.surahNumber}:{ayah.numberInSurah}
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
                        >
                          <BookOpenText size={11} />
                          <span>Tafsir</span>
                        </button>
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
                          !showTransliteration ? 'ayah-translation-standalone' : ''
                        }`}
                      >
                        {ayah.translationText}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mushaf-bottom-nav">
              <button
                type="button"
                className="btn-secondary"
                disabled={activeItemIndex === 0}
                onClick={() => {
                  shouldAutoPlayRef.current = false;
                  setActiveItemIndex((i) => Math.max(0, i - 1));
                }}
              >
                <ChevronLeft size={16} />
                <span>Previous</span>
              </button>

              <button
                type="button"
                className="btn-continue btn-sm"
                onClick={handleManualCompletePass}
              >
                <CheckCircle2 size={16} />
                <span>
                  {activeItem.recommendedRepeats > 1 &&
                  currentRepeatsDone + 1 < activeItem.recommendedRepeats
                    ? `Mark Recited (${currentRepeatsDone + 1}/${activeItem.recommendedRepeats}×)`
                    : 'Mark Recited & Continue'}
                </span>
              </button>

              <button
                type="button"
                className="btn-secondary"
                disabled={activeItemIndex >= NIGHT_SUNNAH_ITEMS.length - 1}
                onClick={() => {
                  shouldAutoPlayRef.current = false;
                  setActiveItemIndex((i) => Math.min(NIGHT_SUNNAH_ITEMS.length - 1, i + 1));
                }}
              >
                <span>Skip Next</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Sticky Controls Dock */}
      <div className="quran-controls-dock">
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
          <div className="controls-group">
            <button
              type="button"
              className="btn-icon"
              disabled={activeAyahIndex === 0}
              onClick={() => {
                repeatAfterMe.resetForNewAyah(isPlaying);
                setActiveAyahIndex((i) => Math.max(0, i - 1));
              }}
              aria-label="Previous Ayah"
            >
              <SkipBack size={18} />
            </button>
            <button
              type="button"
              className="btn-play-toggle"
              onClick={togglePlay}
              disabled={!activeAyah}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause size={20} fill="currentColor" />
              ) : (
                <Play size={20} fill="currentColor" />
              )}
            </button>
            <button
              type="button"
              className="btn-icon"
              disabled={activeAyahIndex >= ayahs.length - 1}
              onClick={() => {
                repeatAfterMe.resetForNewAyah(isPlaying);
                setActiveAyahIndex((i) => Math.min(ayahs.length - 1, i + 1));
              }}
              aria-label="Next Ayah"
            >
              <SkipForward size={18} />
            </button>
            <button
              type="button"
              className="btn-rewind"
              onClick={replayCurrentAyah}
            >
              <RotateCcw size={14} />
              <span>
                Replay<span className="replay-word-extra"> Ayah</span>
              </span>
            </button>
          </div>

          <div className="controls-group controls-study">
            <ReciterCombobox
              value={reciterId}
              onValueChange={onReciterChange}
              size="sm"
              preferredSide="top"
              align="start"
              showHeadphonesIcon
              className="w-[185px] bg-secondary border-border text-foreground font-semibold"
              ariaLabel="Switch Reciter"
              placeholder="Reciter"
            />

            <div className="segmented-control" role="group" aria-label="Playback speed">
              <span className="control-prefix-icon">
                <Gauge size={14} />
              </span>
              {ALLOWED_SPEEDS.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  className={`seg-btn ${playbackRate === speed ? 'seg-btn-active' : ''}`}
                  onClick={() => onPlaybackRateChange(speed)}
                >
                  {speed}x
                </button>
              ))}
            </div>
          </div>

          <div className="controls-group controls-right">
            <button
              type="button"
              className="btn-icon"
              onClick={() => {
                if (audioRef.current) {
                  const next = !audioRef.current.muted;
                  audioRef.current.muted = next;
                  setIsMuted(next);
                }
              }}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
          </div>
        </div>
      </div>
      {/* Night Sunnah Completion Celebration + Confetti */}
      <NightSunnahCelebrationModal
        open={Boolean(celebration?.open)}
        sessionHasanat={sessionHasanat}
        todayHasanat={todayHasanat}
        nightStreak={Math.max(1, nightStreak)}
        completedCount={celebration?.completedCount ?? requiredNightIds.length}
        totalRequired={celebration?.totalRequired ?? requiredNightIds.length}
        autoReturnToDashboard={true}
        onReturnToDashboard={() => {
          setCelebration(null);
          onBackDashboard();
        }}
        onStay={() => setCelebration(null)}
      />

      {/* Tafsir, Why Revealed & Seerah Context Sheet */}
      <TafsirContextSheet
        open={tafsirSheet.open}
        initialTab={tafsirSheet.tab}
        surahNumber={activeItem.surahNumber}
        surahEnglishName={activeItem.title}
        surahArabicName={activeItem.arabicTitle}
        ayah={tafsirSheet.ayahIndex !== null ? ayahs[tafsirSheet.ayahIndex] ?? null : null}
        asbabMap={asbabMap}
        hasPrevAyah={tafsirSheet.ayahIndex !== null && tafsirSheet.ayahIndex > 0}
        hasNextAyah={tafsirSheet.ayahIndex !== null && tafsirSheet.ayahIndex < ayahs.length - 1}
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
              prev.ayahIndex !== null ? Math.min(ayahs.length - 1, prev.ayahIndex + 1) : null,
          }))
        }
        onClose={() => setTafsirSheet((prev) => ({ ...prev, open: false }))}
      />
    </section>
  );
};
