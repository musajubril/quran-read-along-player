import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookA,
  BookOpenText,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Gauge,
  History,
  Languages,
  Mic,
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
import { ARABIC_FONT_OPTIONS, type ArabicFontId } from '../data/arabicFonts';
import {
  getSurahRevelationOrder,
  getSurahSeerahEra,
} from '../data/seerahTimeline';
import type { SunnahRoutineSpec } from '../data/sunnahRoutines';
import { useRepeatAfterMe } from '../hooks/useRepeatAfterMe';
import { useWakeLock } from '../hooks/useWakeLock';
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
import { NightSunnahCelebrationModal } from './NightSunnahCelebrationModal';
import { ReciterCombobox } from './ReciterCombobox';
import { RepeatAfterMeBar } from './RepeatAfterMeBar';
import { TafsirContextSheet, type TafsirSheetTab } from './TafsirContextSheet';

interface LoadedAyahEntry {
  ayah: QuranAyah;
  surahNumber: number;
  segmentHeader?: string;
}

interface SunnahRoutineReaderProps {
  /** One or more routine specs (e.g., 1 daily routine, or 5 Weekly Jumu'ah chapters) */
  items: SunnahRoutineSpec[];
  initialItemId: string;
  modeBadgeLabel: string;
  completedIds: string[];
  requiredIds: string[];
  repeatsById: Record<string, number>;
  streakCount: number;
  streakLabel: string;
  streakUnitSingular: string;
  streakUnitPlural: string;
  celebrationTitle: string;
  celebrationSubtitle: string;
  celebrationDuaQuote: string;
  celebrationDuaMeaning: string;
  todayHasanat: number;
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
  onItemPassCompleted: (itemId: string) => void;
  onBackDashboard: () => void;
}

export const SunnahRoutineReader: React.FC<SunnahRoutineReaderProps> = ({
  items,
  initialItemId,
  modeBadgeLabel,
  completedIds,
  requiredIds,
  repeatsById,
  streakCount,
  streakLabel,
  streakUnitSingular,
  streakUnitPlural,
  celebrationTitle,
  celebrationSubtitle,
  celebrationDuaQuote,
  celebrationDuaMeaning,
  todayHasanat,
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
  onItemPassCompleted,
  onBackDashboard,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ayahRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [activeItemIndex, setActiveItemIndex] = useState<number>(() => {
    const idx = items.findIndex((i) => i.id === initialItemId);
    return idx >= 0 ? idx : 0;
  });

  const activeItem = items[activeItemIndex] ?? items[0];
  const [entries, setEntries] = useState<LoadedAyahEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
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
  const [asbabBySurah, setAsbabBySurah] = useState<Record<number, Record<number, string>>>({});
  const [tafsirSheet, setTafsirSheet] = useState<{
    open: boolean;
    tab: TafsirSheetTab;
    entryIndex: number | null;
  }>({ open: false, tab: 'tafsir', entryIndex: null });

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
  const { resetForNewAyah: resetRepeat, markPlaying: markRepeatPlaying, markPausedByUser } =
    repeatAfterMe;

  const wakeLock = useWakeLock(isPlaying || repeatAfterMe.phase === 'your-turn');

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Load all Surah segments for the active routine item
  useEffect(() => {
    let cancelled = false;
    resetRepeat(false);
    setIsLoading(true);
    setLoadError(null);
    setActiveAyahIndex(0);

    async function loadSegments() {
      try {
        const fetchedSurahs = await Promise.all(
          activeItem.segments.map((seg) => fetchSurahDetail(seg.surahNumber, reciterId))
        );
        if (cancelled) return;

        const combined: LoadedAyahEntry[] = [];
        activeItem.segments.forEach((seg, idx) => {
          const detail = fetchedSurahs[idx];
          const sliced = detail.ayahs.filter(
            (a) => a.numberInSurah >= seg.startAyah && a.numberInSurah <= seg.endAyah
          );
          sliced.forEach((ayah, aIdx) => {
            combined.push({
              ayah,
              surahNumber: seg.surahNumber,
              segmentHeader:
                aIdx === 0 && activeItem.segments.length > 1
                  ? seg.label ?? detail.surah.englishName
                  : undefined,
            });
          });
        });

        setEntries(combined);
        setIsLoading(false);
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load verses. Check your internet connection.'
        );
        setIsLoading(false);
      }
    }

    void loadSegments();
    return () => {
      cancelled = true;
    };
  }, [activeItem, reciterId, reloadNonce, resetRepeat]);

  // Background-load Asbab al-Nuzul for every Surah inside the active routine item
  useEffect(() => {
    let cancelled = false;
    setTafsirSheet((prev) => (prev.open ? { ...prev, open: false } : prev));
    const uniqueSurahs = Array.from(new Set(activeItem.segments.map((s) => s.surahNumber)));
    void Promise.all(
      uniqueSurahs.map(async (sNum) => [sNum, await fetchSurahAsbabAlNuzul(sNum)] as const)
    ).then((pairs) => {
      if (cancelled) return;
      const next: Record<number, Record<number, string>> = {};
      for (const [sNum, map] of pairs) next[sNum] = map;
      setAsbabBySurah(next);
    });
    return () => {
      cancelled = true;
    };
  }, [activeItem]);

  const primarySurahNumber = activeItem.segments[0]?.surahNumber ?? 1;
  const primaryRevOrder = useMemo(
    () => getSurahRevelationOrder(primarySurahNumber),
    [primarySurahNumber]
  );
  const primaryEra = useMemo(
    () => getSurahSeerahEra(primarySurahNumber),
    [primarySurahNumber]
  );

  const activeEntry = entries[activeAyahIndex] ?? null;
  const activeAyah = activeEntry?.ayah ?? null;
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

  // Apply speed immediately mid-ayah without restarting
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    applyPlaybackSettings(audio, playbackRate);
  }, [playbackRate, applyPlaybackSettings]);

  useEffect(() => {
    if (!activeEntry) return;
    if (activeAyahIndex === 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const key = `${activeEntry.surahNumber}:${activeEntry.ayah.numberInSurah}`;
    const el = ayahRefs.current[key];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeEntry, activeAyahIndex]);

  const replayCurrentAyah = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !activeAyah) return;
    segmentEndedRef.current = false;
    audio.currentTime = activeAyah.audioStartSec ?? 0;
    setAyahTime(0);
    applyPlaybackSettings(audio, playbackRateRef.current);
    shouldAutoPlayRef.current = true;
    markRepeatPlaying();
    void audio
      .play()
      .then(() => applyPlaybackSettings(audio, playbackRateRef.current))
      .catch(() => setIsPlaying(false));
  }, [activeAyah, applyPlaybackSettings, markRepeatPlaying]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !activeAyah) return;
    if (repeatAfterMe.phase === 'your-turn') {
      markPausedByUser();
      shouldAutoPlayRef.current = false;
      setIsPlaying(false);
      return;
    }
    if (audio.paused || audio.ended) {
      shouldAutoPlayRef.current = true;
      markRepeatPlaying();
      void audio.play().catch(() => setIsPlaying(false));
    } else {
      shouldAutoPlayRef.current = false;
      audio.pause();
    }
  };

  const maybeTriggerCelebration = useCallback(
    (justCompletedItemId: string, isLastInList: boolean): boolean => {
      const wasMetBefore = requiredIds.every((id) => completedIds.includes(id));
      const nextCompletedIds = completedIds.includes(justCompletedItemId)
        ? completedIds
        : [...completedIds, justCompletedItemId];
      const isMetNow = requiredIds.every((id) => nextCompletedIds.includes(id));
      const justMet = !wasMetBefore && isMetNow;

      if (justMet || isLastInList) {
        shouldAutoPlayRef.current = false;
        resetRepeat(false);
        audioRef.current?.pause();
        setIsPlaying(false);

        const doneRequired = requiredIds.filter((id) => nextCompletedIds.includes(id)).length;
        setCelebration({
          open: true,
          completedCount: isLastInList && wasMetBefore ? nextCompletedIds.length : doneRequired,
          totalRequired: isLastInList && wasMetBefore ? items.length : requiredIds.length,
        });
        return true;
      }
      return false;
    },
    [completedIds, items.length, requiredIds, resetRepeat]
  );

  const advanceAfterAyahFinished = () => {
    if (activeAyahIndex + 1 < entries.length) {
      resetRepeat(true);
      shouldAutoPlayRef.current = true;
      setActiveAyahIndex((i) => i + 1);
      return;
    }

    // Completed one full pass of this routine item
    const nextRep = Math.min(activeItem.recommendedRepeats, currentRepeatsDone + 1);
    onItemPassCompleted(activeItem.id);

    if (nextRep < activeItem.recommendedRepeats) {
      showToast(
        `${activeItem.title}: ${nextRep}/${activeItem.recommendedRepeats}× completed — repeating`
      );
      resetRepeat(true);
      shouldAutoPlayRef.current = true;
      setActiveAyahIndex(0);
      if (activeAyahIndex === 0) {
        replayCurrentAyah();
      }
      return;
    }

    const isLastInList = activeItemIndex >= items.length - 1;
    if (maybeTriggerCelebration(activeItem.id, isLastInList)) {
      return;
    }

    showToast(`Completed ${activeItem.title}!`);
    if (activeItemIndex + 1 < items.length) {
      shouldAutoPlayRef.current = true;
      setActiveItemIndex((i) => i + 1);
    } else {
      shouldAutoPlayRef.current = false;
      setIsPlaying(false);
    }
  };

  const handleAyahEnded = () => {
    if (!activeAyah) return;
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
    resetRepeat(false);
    const passLetters = entries.reduce((sum, e) => sum + countArabicLetters(e.ayah.arabicText), 0);
    if (passLetters > 0) {
      onAyahCompleted(passLetters);
      setSessionHasanat((prev) => prev + passLetters * HASANAT_PER_LETTER);
    }

    const nextRep = Math.min(activeItem.recommendedRepeats, currentRepeatsDone + 1);
    onItemPassCompleted(activeItem.id);

    if (nextRep < activeItem.recommendedRepeats) {
      showToast(`${activeItem.title}: ${nextRep}/${activeItem.recommendedRepeats}× recorded`);
    } else {
      const isLastInList = activeItemIndex >= items.length - 1;
      if (maybeTriggerCelebration(activeItem.id, isLastInList)) {
        return;
      }
      showToast(`Completed ${activeItem.title}!`);
      if (activeItemIndex + 1 < items.length) {
        shouldAutoPlayRef.current = false;
        setActiveItemIndex((i) => i + 1);
      }
    }
  };

  const itemPercent = useMemo(() => {
    if (entries.length === 0) return 0;
    return Math.round(((activeAyahIndex + 1) / entries.length) * 100);
  }, [entries.length, activeAyahIndex]);

  const ayahPercent =
    ayahDuration > 0 ? Math.min(100, (ayahTime / ayahDuration) * 100) : 0;

  return (
    <section className="quran-player-shell" aria-label={`${modeBadgeLabel} Reader`}>
      <audio
        ref={audioRef}
        preload="auto"
        onPlay={(e) => {
          applyPlaybackSettings(e.currentTarget, playbackRateRef.current);
          markRepeatPlaying();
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
              <span className="routine-mode-pill">
                <Calendar size={12} /> {modeBadgeLabel}
                {items.length > 1 ? ` ${activeItemIndex + 1}/${items.length}` : ''}
              </span>
              {activeItem.recommendedRepeats > 1 && (
                <span className="night-repeat-pill">
                  Pass{' '}
                  {Math.min(
                    activeItem.recommendedRepeats,
                    currentRepeatsDone + (isItemDone ? 0 : 1)
                  )}
                  /{activeItem.recommendedRepeats}×
                </span>
              )}
              {isItemDone && (
                <span className="completed-pill">
                  <CheckCircle2 size={12} /> Completed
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

      {/* Multi-item Stepper (e.g. Weekly Jumu'ah chapters) */}
      {items.length > 1 && (
        <div className="night-stepper">
          {items.map((item, idx) => {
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
                <span>{item.title.replace('Surah ', '')}</span>
              </button>
            );
          })}
        </div>
      )}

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
              onClick={() => setReloadNonce((n) => n + 1)}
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
                <span>{activeItem.whenLabel}</span>
              </div>
              <button
                type="button"
                className="surah-seerah-trigger"
                onClick={() =>
                  setTafsirSheet({ open: true, tab: 'seerah', entryIndex: null })
                }
              >
                <Compass size={13} />
                <span>
                  Revealed #{primaryRevOrder} of 114 · {primaryEra.shortLabel}
                </span>
                <span className="surah-seerah-cta">
                  <History size={12} /> Life of Prophet ﷺ →
                </span>
              </button>
              <p className="night-banner-virtue">{activeItem.virtueNote}</p>
            </header>

            <div className={`ayah-list ayah-font-${arabicFontSize}`}>
              {entries.map((entry, idx) => {
                const { ayah, surahNumber, segmentHeader } = entry;
                const isActive = idx === activeAyahIndex;
                const refKey = `${surahNumber}:${ayah.numberInSurah}`;
                return (
                  <React.Fragment key={`${surahNumber}-${ayah.number}`}>
                    {segmentHeader && (
                      <div className="routine-segment-divider">
                        <span>{segmentHeader}</span>
                      </div>
                    )}
                    <div
                      ref={(el) => {
                        ayahRefs.current[refKey] = el;
                      }}
                      className={`ayah-card ${isActive ? 'ayah-card-active' : ''} ${
                        isActive && repeatAfterMe.phase === 'your-turn' ? 'ayah-card-your-turn' : ''
                      }`}
                      onClick={() => {
                        resetRepeat(true);
                        shouldAutoPlayRef.current = true;
                        setActiveAyahIndex(idx);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          resetRepeat(true);
                          shouldAutoPlayRef.current = true;
                          setActiveAyahIndex(idx);
                        }
                      }}
                    >
                      <div className="ayah-card-header">
                        <span className="ayah-key-badge">
                          {surahNumber}:{ayah.numberInSurah}
                        </span>
                        <div className="ayah-card-tags">
                          {asbabBySurah[surahNumber]?.[ayah.numberInSurah] && (
                            <button
                              type="button"
                              className="ayah-asbab-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                setTafsirSheet({ open: true, tab: 'asbab', entryIndex: idx });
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
                              setTafsirSheet({ open: true, tab: 'tafsir', entryIndex: idx });
                            }}
                          >
                            <BookOpenText size={11} />
                            <span>Tafsir</span>
                          </button>
                          {isActive && (
                            <span
                              className={
                                repeatAfterMe.phase === 'your-turn'
                                  ? 'pill-your-turn'
                                  : 'pill-playing'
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
                  </React.Fragment>
                );
              })}
            </div>

            <div className="mushaf-bottom-nav">
              {items.length > 1 ? (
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
              ) : (
                <button type="button" className="btn-secondary" onClick={onBackDashboard}>
                  <ChevronLeft size={16} />
                  <span>Dashboard</span>
                </button>
              )}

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
                    : items.length > 1 && activeItemIndex < items.length - 1
                      ? 'Mark Recited & Continue'
                      : 'Mark Completed'}
                </span>
              </button>

              {items.length > 1 && (
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={activeItemIndex >= items.length - 1}
                  onClick={() => {
                    shouldAutoPlayRef.current = false;
                    setActiveItemIndex((i) => Math.min(items.length - 1, i + 1));
                  }}
                >
                  <span>Skip Next</span>
                  <ChevronRight size={16} />
                </button>
              )}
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
                resetRepeat(isPlaying);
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
              disabled={activeAyahIndex >= entries.length - 1}
              onClick={() => {
                resetRepeat(isPlaying);
                setActiveAyahIndex((i) => Math.min(entries.length - 1, i + 1));
              }}
              aria-label="Next Ayah"
            >
              <SkipForward size={18} />
            </button>
            <button type="button" className="btn-rewind" onClick={replayCurrentAyah}>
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

      {/* Completion Celebration + Confetti */}
      <NightSunnahCelebrationModal
        open={Boolean(celebration?.open)}
        sessionHasanat={sessionHasanat}
        todayHasanat={todayHasanat}
        nightStreak={Math.max(1, streakCount)}
        completedCount={celebration?.completedCount ?? requiredIds.length}
        totalRequired={celebration?.totalRequired ?? requiredIds.length}
        autoReturnToDashboard={true}
        title={celebrationTitle}
        subtitle={celebrationSubtitle}
        duaQuote={celebrationDuaQuote}
        duaMeaning={celebrationDuaMeaning}
        streakLabel={streakLabel}
        streakUnitSingular={streakUnitSingular}
        streakUnitPlural={streakUnitPlural}
        onReturnToDashboard={() => {
          setCelebration(null);
          onBackDashboard();
        }}
        onStay={() => setCelebration(null)}
      />

      {/* Tafsir, Why Revealed & Seerah Context Sheet */}
      {(() => {
        const sheetEntry =
          tafsirSheet.entryIndex !== null ? entries[tafsirSheet.entryIndex] ?? null : null;
        const sheetSurahNum = sheetEntry?.surahNumber ?? primarySurahNumber;
        return (
          <TafsirContextSheet
            open={tafsirSheet.open}
            initialTab={tafsirSheet.tab}
            surahNumber={sheetSurahNum}
            surahEnglishName={sheetEntry?.segmentHeader ?? activeItem.title}
            surahArabicName={activeItem.arabicTitle}
            ayah={sheetEntry?.ayah ?? null}
            asbabMap={asbabBySurah[sheetSurahNum] ?? {}}
            hasPrevAyah={tafsirSheet.entryIndex !== null && tafsirSheet.entryIndex > 0}
            hasNextAyah={
              tafsirSheet.entryIndex !== null && tafsirSheet.entryIndex < entries.length - 1
            }
            onPrevAyah={() =>
              setTafsirSheet((prev) => ({
                ...prev,
                entryIndex: prev.entryIndex !== null ? Math.max(0, prev.entryIndex - 1) : null,
              }))
            }
            onNextAyah={() =>
              setTafsirSheet((prev) => ({
                ...prev,
                entryIndex:
                  prev.entryIndex !== null
                    ? Math.min(entries.length - 1, prev.entryIndex + 1)
                    : null,
              }))
            }
            onClose={() => setTafsirSheet((prev) => ({ ...prev, open: false }))}
          />
        );
      })()}
    </section>
  );
};
