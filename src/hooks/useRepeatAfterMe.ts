import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlaybackSpeed } from '../types';

export type RepeatCountOption = 1 | 2 | 3 | 5;
export type RepeatPauseMode = 'match' | 'short' | 'off';
export type RepeatPhase = 'idle' | 'listening' | 'your-turn';

interface StoredRepeatPrefs {
  repeatsPerAyah: RepeatCountOption;
  pauseMode: RepeatPauseMode;
}

const STORAGE_KEY = 'quran_repeat_after_me_prefs_v1';
const VALID_REPEATS = new Set<number>([1, 2, 3, 5]);
const VALID_PAUSE_MODES = new Set<string>(['match', 'short', 'off']);

function loadPrefs(): StoredRepeatPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { repeatsPerAyah: 2, pauseMode: 'match' };
    const parsed = JSON.parse(raw) as Partial<StoredRepeatPrefs>;
    return {
      repeatsPerAyah:
        typeof parsed.repeatsPerAyah === 'number' && VALID_REPEATS.has(parsed.repeatsPerAyah)
          ? (parsed.repeatsPerAyah as RepeatCountOption)
          : 2,
      pauseMode:
        typeof parsed.pauseMode === 'string' && VALID_PAUSE_MODES.has(parsed.pauseMode)
          ? (parsed.pauseMode as RepeatPauseMode)
          : 'match',
    };
  } catch {
    return { repeatsPerAyah: 2, pauseMode: 'match' };
  }
}

function savePrefs(prefs: StoredRepeatPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export interface RepeatStepCallbacks {
  replayCurrentAyah: () => void;
  advanceNextAyah: () => void;
  onLearnerTurnCompleted?: () => void;
}

export interface UseRepeatAfterMeOptions {
  currentPlaybackRate: PlaybackSpeed;
  onPlaybackRateChange: (rate: PlaybackSpeed) => void;
  onToast?: (message: string) => void;
}

export function useRepeatAfterMe({
  currentPlaybackRate,
  onPlaybackRateChange,
  onToast,
}: UseRepeatAfterMeOptions) {
  const initialPrefs = loadPrefs();
  const [enabled, setEnabled] = useState(false);
  const [repeatsPerAyah, setRepeatsPerAyahState] = useState<RepeatCountOption>(
    initialPrefs.repeatsPerAyah
  );
  const [pauseMode, setPauseModeState] = useState<RepeatPauseMode>(initialPrefs.pauseMode);

  const [phase, setPhase] = useState<RepeatPhase>('idle');
  const [currentRep, setCurrentRep] = useState(1);
  const [turnRemainingMs, setTurnRemainingMs] = useState(0);
  const [turnTotalMs, setTurnTotalMs] = useState(0);

  // Refs for synchronous access inside audio event handlers & timers
  const enabledRef = useRef(enabled);
  const repeatsRef = useRef(repeatsPerAyah);
  const pauseModeRef = useRef(pauseMode);
  const currentRepRef = useRef(currentRep);
  const previousSpeedRef = useRef<PlaybackSpeed | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const breathTimeoutRef = useRef<number | null>(null);
  const pendingCallbacksRef = useRef<RepeatStepCallbacks | null>(null);

  enabledRef.current = enabled;
  repeatsRef.current = repeatsPerAyah;
  pauseModeRef.current = pauseMode;
  currentRepRef.current = currentRep;

  const clearTimers = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (breathTimeoutRef.current !== null) {
      window.clearTimeout(breathTimeoutRef.current);
      breathTimeoutRef.current = null;
    }
    pendingCallbacksRef.current = null;
    setTurnRemainingMs(0);
    setTurnTotalMs(0);
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const resetForNewAyah = useCallback(
    (startingPlayback = false) => {
      clearTimers();
      currentRepRef.current = 1;
      setCurrentRep(1);
      setPhase(enabledRef.current && startingPlayback ? 'listening' : 'idle');
    },
    [clearTimers]
  );

  const setRepeatsPerAyah = useCallback((count: RepeatCountOption) => {
    setRepeatsPerAyahState(count);
    repeatsRef.current = count;
    savePrefs({ repeatsPerAyah: count, pauseMode: pauseModeRef.current });
  }, []);

  const setPauseMode = useCallback((mode: RepeatPauseMode) => {
    setPauseModeState(mode);
    pauseModeRef.current = mode;
    savePrefs({ repeatsPerAyah: repeatsRef.current, pauseMode: mode });
  }, []);

  const toggleEnabled = useCallback(() => {
    clearTimers();
    if (!enabledRef.current) {
      // Turning Repeat After Me ON -> remember current speed and default to 0.75x
      previousSpeedRef.current = currentPlaybackRate;
      enabledRef.current = true;
      setEnabled(true);
      currentRepRef.current = 1;
      setCurrentRep(1);
      setPhase('listening');
      if (currentPlaybackRate !== 0.75) {
        onPlaybackRateChange(0.75);
      }
      onToast?.(
        `Repeat After Me ON · 0.75x · ${repeatsRef.current}× per ayah`
      );
    } else {
      // Turning Repeat After Me OFF -> restore previous speed
      enabledRef.current = false;
      setEnabled(false);
      currentRepRef.current = 1;
      setCurrentRep(1);
      setPhase('idle');
      if (previousSpeedRef.current !== null && previousSpeedRef.current !== currentPlaybackRate) {
        onPlaybackRateChange(previousSpeedRef.current);
      }
      previousSpeedRef.current = null;
      onToast?.('Repeat After Me OFF');
    }
  }, [clearTimers, currentPlaybackRate, onPlaybackRateChange, onToast]);

  const finishCurrentStep = useCallback(
    (callbacks: RepeatStepCallbacks, creditLearnerTurn: boolean) => {
      clearTimers();
      if (creditLearnerTurn) {
        callbacks.onLearnerTurnCompleted?.();
      }
      if (!enabledRef.current) {
        setPhase('idle');
        return;
      }

      if (currentRepRef.current < repeatsRef.current) {
        const nextRep = currentRepRef.current + 1;
        currentRepRef.current = nextRep;
        setCurrentRep(nextRep);
        setPhase('listening');
        callbacks.replayCurrentAyah();
      } else {
        currentRepRef.current = 1;
        setCurrentRep(1);
        setPhase('listening');
        callbacks.advanceNextAyah();
      }
    },
    [clearTimers]
  );

  /**
   * Call when an Ayah's <audio> finishes playing (`onEnded`).
   * Returns `true` if Repeat After Me handled the transition; `false` to run normal playback advance.
   */
  const handleAyahEnded = useCallback(
    (
      ayahDurationSeconds: number,
      activeSpeed: PlaybackSpeed,
      callbacks: RepeatStepCallbacks
    ): boolean => {
      if (!enabledRef.current) return false;
      clearTimers();

      const mode = pauseModeRef.current;

      if (mode === 'off') {
        // Listen-only repeat: brief 400ms breath between recitations
        pendingCallbacksRef.current = callbacks;
        breathTimeoutRef.current = window.setTimeout(() => {
          breathTimeoutRef.current = null;
          finishCurrentStep(callbacks, false);
        }, 400);
        return true;
      }

      // Compute dynamic "Your Turn — Recite Aloud" pause duration
      let pauseSeconds: number;
      if (mode === 'short') {
        pauseSeconds = 3.5;
      } else {
        const safeDur =
          Number.isFinite(ayahDurationSeconds) && ayahDurationSeconds > 0
            ? ayahDurationSeconds
            : 4.0;
        const recitedWallSec = safeDur / Math.max(0.5, activeSpeed);
        pauseSeconds = Math.min(20, Math.max(3, Math.round(recitedWallSec * 1.15)));
      }

      const totalMs = Math.round(pauseSeconds * 1000);
      const startedAt = Date.now();
      pendingCallbacksRef.current = callbacks;
      setPhase('your-turn');
      setTurnTotalMs(totalMs);
      setTurnRemainingMs(totalMs);

      timerIntervalRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const left = Math.max(0, totalMs - elapsed);
        setTurnRemainingMs(left);
        if (left <= 0) {
          finishCurrentStep(callbacks, true);
        }
      }, 100);

      return true;
    },
    [clearTimers, finishCurrentStep]
  );

  const skipYourTurn = useCallback(() => {
    const callbacks = pendingCallbacksRef.current;
    if (!callbacks) return;
    finishCurrentStep(callbacks, true);
  }, [finishCurrentStep]);

  const hearAgainNow = useCallback(() => {
    const callbacks = pendingCallbacksRef.current;
    clearTimers();
    if (!enabledRef.current) return;
    setPhase('listening');
    callbacks?.replayCurrentAyah();
  }, [clearTimers]);

  const markPlaying = useCallback(() => {
    if (enabledRef.current) {
      setPhase('listening');
    }
  }, []);

  const markPausedByUser = useCallback(() => {
    if (phase === 'your-turn') {
      clearTimers();
      setPhase('idle');
    }
  }, [phase, clearTimers]);

  return {
    enabled,
    repeatsPerAyah,
    pauseMode,
    phase,
    currentRep,
    turnRemainingMs,
    turnTotalMs,
    toggleEnabled,
    setRepeatsPerAyah,
    setPauseMode,
    resetForNewAyah,
    handleAyahEnded,
    skipYourTurn,
    hearAgainNow,
    markPlaying,
    markPausedByUser,
  };
}
