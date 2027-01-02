import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Languages,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { SunnahDhikrStep } from '../data/sunnahAdhkar';
import { fetchSurahDetail, getReciterById } from '../services/quranApi';
import type { QuranAyah } from '../types/quran';
import { countArabicLetters } from '../utils/hasanat';
import { NightSunnahCelebrationModal } from './NightSunnahCelebrationModal';

interface AdhkarDeckReaderProps {
  title: string;
  subtitle: string;
  badgeLabel: string;
  steps: SunnahDhikrStep[];
  reciterId: string;
  todayHasanat: number;
  streakCount: number;
  streakLabel: string;
  streakUnitSingular: string;
  streakUnitPlural: string;
  celebrationTitle: string;
  celebrationSubtitle: string;
  celebrationDuaQuote: string;
  celebrationDuaMeaning: string;
  /** Optional shortcut CTA to continue into Night Sunnah Quran verses right after Bedtime Duas */
  followUpActionLabel?: string;
  onFollowUpAction?: () => void;
  onAyahAudioCompleted: (letters: number) => void;
  onDeckCompleted: () => void;
  onBackDashboard: () => void;
}

export const AdhkarDeckReader: React.FC<AdhkarDeckReaderProps> = ({
  title,
  subtitle,
  badgeLabel,
  steps,
  reciterId,
  todayHasanat,
  streakCount,
  streakLabel,
  streakUnitSingular,
  streakUnitPlural,
  celebrationTitle,
  celebrationSubtitle,
  celebrationDuaQuote,
  celebrationDuaMeaning,
  followUpActionLabel,
  onFollowUpAction,
  onAyahAudioCompleted,
  onDeckCompleted,
  onBackDashboard,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [showTranslit, setShowTranslit] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [showCelebration, setShowCelebration] = useState(false);
  const [sessionHasanat, setSessionHasanat] = useState(0);
  const completedNotifiedRef = useRef(false);

  // Embedded Quran audio state for Quran steps (Ayat al-Kursi / Three Quls)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [quranAyahs, setQuranAyahs] = useState<QuranAyah[]>([]);
  const [ayahCursor, setAyahCursor] = useState(0);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const activeStep = steps[activeIdx] ?? steps[0];
  const reciterInfo = useMemo(() => getReciterById(reciterId), [reciterId]);

  const currentCount = counts[activeStep.id] ?? 0;
  const isStepDone = currentCount >= activeStep.targetCount;

  const completedStepsCount = useMemo(
    () => steps.filter((s) => (counts[s.id] ?? 0) >= s.targetCount).length,
    [steps, counts]
  );

  // Stop embedded audio whenever step changes
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = '';
    }
    setIsPlayingAudio(false);
    setQuranAyahs([]);
    setAyahCursor(0);
  }, [activeStep.id]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
    };
  }, []);

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(12);
      } catch {
        // Ignore on unsupported devices
      }
    }
  };

  const checkAllCompleted = (nextCounts: Record<string, number>) => {
    const allDone = steps.every((s) => (nextCounts[s.id] ?? 0) >= s.targetCount);
    if (allDone && !completedNotifiedRef.current) {
      completedNotifiedRef.current = true;
      onDeckCompleted();
      setShowCelebration(true);
    }
  };

  const handleTapCounter = () => {
    triggerHaptic();
    setCounts((prev) => {
      const cur = prev[activeStep.id] ?? 0;
      if (cur >= activeStep.targetCount) return prev;
      const nextVal = cur + 1;
      const nextCounts = { ...prev, [activeStep.id]: nextVal };

      if (nextVal >= activeStep.targetCount) {
        // Auto-advance smoothly to next unfinished step after a brief beat
        if (activeIdx + 1 < steps.length) {
          window.setTimeout(() => {
            setActiveIdx((idx) => (idx < steps.length - 1 ? idx + 1 : idx));
          }, 340);
        }
        checkAllCompleted(nextCounts);
      }
      return nextCounts;
    });
  };

  const handleCompleteStepNow = () => {
    triggerHaptic();
    setCounts((prev) => {
      const nextCounts = { ...prev, [activeStep.id]: activeStep.targetCount };
      if (activeIdx + 1 < steps.length) {
        window.setTimeout(() => {
          setActiveIdx((idx) => (idx < steps.length - 1 ? idx + 1 : idx));
        }, 220);
      }
      checkAllCompleted(nextCounts);
      return nextCounts;
    });
  };

  const handleResetStep = () => {
    setCounts((prev) => ({ ...prev, [activeStep.id]: 0 }));
  };

  const playAyahAt = (list: QuranAyah[], idx: number) => {
    const audio = audioRef.current;
    const ayah = list[idx];
    if (!audio || !ayah) return;
    setAyahCursor(idx);
    const startSec = ayah.audioStartSec ?? 0;
    const isSameUrl = audio.src === ayah.audioUrl;
    if (isSameUrl && audio.readyState >= 1) {
      if (Math.abs(audio.currentTime - startSec) > 0.45) {
        audio.currentTime = startSec;
      }
      void audio
        .play()
        .then(() => setIsPlayingAudio(true))
        .catch(() => setIsPlayingAudio(false));
      return;
    }
    audio.src = ayah.audioUrl;
    audio.onloadedmetadata = () => {
      if (startSec > 0) audio.currentTime = startSec;
    };
    audio.load();
    void audio
      .play()
      .then(() => setIsPlayingAudio(true))
      .catch(() => setIsPlayingAudio(false));
  };

  const handleToggleQuranAudio = async () => {
    if (!activeStep.quranSegments?.length) return;
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlayingAudio) {
      audio.pause();
      setIsPlayingAudio(false);
      return;
    }

    if (quranAyahs.length > 0 && audio.src) {
      void audio
        .play()
        .then(() => setIsPlayingAudio(true))
        .catch(() => setIsPlayingAudio(false));
      return;
    }

    setLoadingAudio(true);
    try {
      const loaded: QuranAyah[] = [];
      for (const seg of activeStep.quranSegments) {
        const detail = await fetchSurahDetail(seg.surahNumber, reciterId);
        const slice = detail.ayahs.filter(
          (a) => a.numberInSurah >= seg.startAyah && a.numberInSurah <= seg.endAyah
        );
        loaded.push(...slice);
      }
      setQuranAyahs(loaded);
      if (loaded.length > 0) {
        playAyahAt(loaded, 0);
      }
    } catch {
      setIsPlayingAudio(false);
    } finally {
      setLoadingAudio(false);
    }
  };

  const handleEmbeddedAudioEnded = () => {
    const finished = quranAyahs[ayahCursor];
    if (finished) {
      const letters = countArabicLetters(finished.arabicText);
      if (letters > 0) {
        onAyahAudioCompleted(letters);
        setSessionHasanat((prev) => prev + letters * 10);
      }
    }

    if (ayahCursor + 1 < quranAyahs.length) {
      playAyahAt(quranAyahs, ayahCursor + 1);
    } else {
      setIsPlayingAudio(false);
      // Increment step repeat count automatically upon finishing recitation audio!
      handleTapCounter();
    }
  };

  const progressPct = Math.round((completedStepsCount / Math.max(1, steps.length)) * 100);
  const stepPct = Math.min(100, Math.round((currentCount / Math.max(1, activeStep.targetCount)) * 100));

  return (
    <section className="adhkar-deck-shell" aria-label={title}>
      <audio
        ref={audioRef}
        preload="auto"
        onTimeUpdate={(e) => {
          const curAyah = quranAyahs[ayahCursor];
          if (
            curAyah?.audioEndSec !== undefined &&
            !e.currentTarget.paused &&
            e.currentTarget.currentTime >= curAyah.audioEndSec - 0.08
          ) {
            e.currentTarget.pause();
            handleEmbeddedAudioEnded();
          }
        }}
        onEnded={handleEmbeddedAudioEnded}
        onPause={() => setIsPlayingAudio(false)}
        onPlay={() => setIsPlayingAudio(true)}
      />

      {/* Top Navigation & Progress Header */}
      <div className="player-topbar">
        <div className="player-topbar-left">
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={onBackDashboard}
          >
            <ChevronLeft size={16} />
            <span>Dashboard</span>
          </button>

          <div className="player-title-group">
            <div className="player-title-line">
              <h2 className="player-surah-title">{title}</h2>
              <span className="surah-badge">{badgeLabel}</span>
            </div>
            <div className="player-surah-meta">
              <span className="track-counter">
                Step {activeIdx + 1} of {steps.length} · {completedStepsCount}/{steps.length} done
              </span>
            </div>
          </div>
        </div>

        <div className="player-topbar-right">
          <button
            type="button"
            className={`btn-sm ${showTranslit ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setShowTranslit((v) => !v)}
          >
            <Languages size={14} />
            <span>Translit</span>
          </button>
          <button
            type="button"
            className={`btn-sm ${showTranslation ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setShowTranslation((v) => !v)}
          >
            <BookOpen size={14} />
            <span>Meaning</span>
          </button>
        </div>
      </div>

      {/* Overall Deck Progress Bar */}
      <div className="adhkar-overall-bar">
        <div className="hero-progress-labels">
          <span>{subtitle}</span>
          <span>{progressPct}%</span>
        </div>
        <div className="progress-track progress-track-xs">
          <div
            className="progress-fill progress-fill-emerald"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Scrollable Step Pills */}
      <div className="adhkar-step-pills" role="tablist" aria-label="Adhkar Steps">
        {steps.map((step, idx) => {
          const done = (counts[step.id] ?? 0) >= step.targetCount;
          const active = idx === activeIdx;
          return (
            <button
              key={step.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`adhkar-step-pill ${active ? 'adhkar-step-pill-active' : ''} ${
                done ? 'adhkar-step-pill-done' : ''
              }`}
              onClick={() => setActiveIdx(idx)}
            >
              {done ? <CheckCircle2 size={13} /> : <span>{idx + 1}.</span>}
              <span>{step.title}</span>
              {step.targetCount > 1 && (
                <span className="adhkar-pill-count">
                  {counts[step.id] ?? 0}/{step.targetCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Active Dhikr Card */}
      <article className={`adhkar-stage-card ${isStepDone ? 'adhkar-stage-done' : ''}`}>
        <div className="adhkar-stage-meta">
          <div>
            <h3 className="adhkar-stage-title">{activeStep.title}</h3>
            <span className="adhkar-stage-source">{activeStep.source}</span>
          </div>
          <span className="adhkar-stage-arabic-title" dir="rtl" lang="ar">
            {activeStep.arabicTitle}
          </span>
        </div>

        <p className="adhkar-arabic-text" dir="rtl" lang="ar">
          {activeStep.arabicText}
        </p>

        {showTranslit && (
          <p className="adhkar-translit-text">{activeStep.transliteration}</p>
        )}

        {showTranslation && (
          <p className="adhkar-translation-text">{activeStep.translation}</p>
        )}

        <div className="adhkar-virtue-box">
          <Sparkles size={14} />
          <span>{activeStep.virtue}</span>
        </div>

        {/* Optional Reciter Audio Strip for Quran Verse Steps (Ayat al-Kursi / Three Quls) */}
        {activeStep.quranSegments && activeStep.quranSegments.length > 0 && (
          <div className="adhkar-audio-strip">
            <button
              type="button"
              className="btn-primary btn-sm"
              disabled={loadingAudio}
              onClick={() => void handleToggleQuranAudio()}
            >
              {loadingAudio ? (
                <Loader2 size={15} className="animate-spin" />
              ) : isPlayingAudio ? (
                <Pause size={15} fill="currentColor" />
              ) : (
                <Play size={15} fill="currentColor" />
              )}
              <span>
                {loadingAudio
                  ? 'Loading Audio...'
                  : isPlayingAudio
                    ? 'Pause Recitation'
                    : `Listen (${reciterInfo.englishName})`}
              </span>
            </button>
            <span className="adhkar-audio-note">
              <Volume2 size={13} />
              <span>Auto-counts + credits Hasanat when finished</span>
            </span>
          </div>
        )}

        {/* Interactive Tap-Anywhere Tasbih Counter */}
        <div className="adhkar-counter-zone">
          <button
            type="button"
            className={`tasbih-tap-circle ${isStepDone ? 'tasbih-tap-done' : ''}`}
            onClick={handleTapCounter}
            aria-label={`Count recitation (${currentCount} of ${activeStep.targetCount})`}
          >
            <span className="tasbih-count-num">
              {isStepDone ? <Check size={34} strokeWidth={3} /> : currentCount}
            </span>
            <span className="tasbih-count-label">
              {isStepDone
                ? `Done (${activeStep.targetCount}×)`
                : activeStep.targetCount === 1
                  ? 'Tap when recited'
                  : `of ${activeStep.targetCount} · Tap`}
            </span>
          </button>

          <div className="adhkar-step-progress-wrap">
            <div className="progress-track progress-track-xs">
              <div
                className="progress-fill progress-fill-emerald"
                style={{ width: `${stepPct}%` }}
              />
            </div>
          </div>

          <div className="adhkar-counter-actions">
            <button
              type="button"
              className="btn-ghost btn-sm"
              disabled={activeIdx === 0}
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft size={15} />
              <span>Prev</span>
            </button>

            {currentCount > 0 && (
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={handleResetStep}
              >
                <RotateCcw size={14} />
                <span>Reset</span>
              </button>
            )}

            {!isStepDone && activeStep.targetCount > 1 && (
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={handleCompleteStepNow}
              >
                <CheckCircle2 size={14} />
                <span>Mark {activeStep.targetCount}× Done</span>
              </button>
            )}

            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={activeIdx >= steps.length - 1}
              onClick={() => setActiveIdx((i) => Math.min(steps.length - 1, i + 1))}
            >
              <span>Next</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        {followUpActionLabel && onFollowUpAction && (
          <div className="adhkar-followup-bar">
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={onFollowUpAction}
            >
              <Sparkles size={14} />
              <span>{followUpActionLabel}</span>
            </button>
          </div>
        )}
      </article>

      <NightSunnahCelebrationModal
        open={showCelebration}
        sessionHasanat={sessionHasanat}
        todayHasanat={todayHasanat}
        nightStreak={Math.max(1, streakCount)}
        completedCount={steps.length}
        totalRequired={steps.length}
        autoReturnToDashboard={!followUpActionLabel}
        title={celebrationTitle}
        subtitle={celebrationSubtitle}
        duaQuote={celebrationDuaQuote}
        duaMeaning={celebrationDuaMeaning}
        streakLabel={streakLabel}
        streakUnitSingular={streakUnitSingular}
        streakUnitPlural={streakUnitPlural}
        onReturnToDashboard={() => {
          setShowCelebration(false);
          if (onFollowUpAction) {
            onFollowUpAction();
          } else {
            onBackDashboard();
          }
        }}
        onStay={() => setShowCelebration(false)}
      />
    </section>
  );
};
