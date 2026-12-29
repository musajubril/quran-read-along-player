import React from 'react';
import { FastForward, Headphones, Mic, RotateCcw, Sparkles } from 'lucide-react';
import type {
  RepeatCountOption,
  RepeatPauseMode,
  RepeatPhase,
} from '../hooks/useRepeatAfterMe';

interface RepeatAfterMeBarProps {
  enabled: boolean;
  phase: RepeatPhase;
  currentRep: number;
  repeatsPerAyah: RepeatCountOption;
  pauseMode: RepeatPauseMode;
  turnRemainingMs: number;
  turnTotalMs: number;
  reciterId: string;
  onChangeRepeats: (count: RepeatCountOption) => void;
  onChangePauseMode: (mode: RepeatPauseMode) => void;
  onSkipTurn: () => void;
  onHearAgain: () => void;
  onSwitchToTeacherReciter?: () => void;
}

const REPEAT_COUNTS: RepeatCountOption[] = [1, 2, 3, 5];
const PAUSE_MODES: Array<{ value: RepeatPauseMode; label: string; title: string }> = [
  { value: 'match', label: 'Match Ayah', title: 'Pause for the same length as the verse so you can recite aloud' },
  { value: 'short', label: '3s', title: 'Short 3.5-second pause after each recitation' },
  { value: 'off', label: 'No Pause', title: 'Listen-only mode: reciter repeats back-to-back' },
];

export const RepeatAfterMeBar: React.FC<RepeatAfterMeBarProps> = ({
  enabled,
  phase,
  currentRep,
  repeatsPerAyah,
  pauseMode,
  turnRemainingMs,
  turnTotalMs,
  reciterId,
  onChangeRepeats,
  onChangePauseMode,
  onSkipTurn,
  onHearAgain,
  onSwitchToTeacherReciter,
}) => {
  if (!enabled) return null;

  const isYourTurn = phase === 'your-turn';
  const remainingSec = Math.ceil(turnRemainingMs / 1000);
  const progressPercent =
    turnTotalMs > 0
      ? Math.min(100, Math.max(0, ((turnTotalMs - turnRemainingMs) / turnTotalMs) * 100))
      : 0;

  return (
    <div
      className={`talqin-bar ${isYourTurn ? 'talqin-bar-turn' : ''}`}
      role="region"
      aria-label="Repeat After Me learning mode"
    >
      <div className="talqin-main-row">
        {/* Live Phase Indicator */}
        <div className="talqin-status-group">
          <span className={`talqin-phase-badge ${isYourTurn ? 'talqin-phase-turn' : 'talqin-phase-listen'}`}>
            {isYourTurn ? <Mic size={14} /> : <Headphones size={14} />}
            <span>
              {isYourTurn
                ? `Your Turn — Recite Aloud (${currentRep}/${repeatsPerAyah})`
                : phase === 'listening'
                  ? `Listening · Reciter (${currentRep}/${repeatsPerAyah})`
                  : `Repeat After Me Ready (${repeatsPerAyah}×)`}
            </span>
          </span>

          {isYourTurn ? (
            <div className="talqin-turn-actions">
              <span className="talqin-countdown-pill">{remainingSec}s</span>
              <button
                type="button"
                className="btn-secondary btn-sm talqin-action-btn"
                onClick={onHearAgain}
                title="Hear the reciter repeat this verse right now"
              >
                <RotateCcw size={13} />
                <span>Hear Again</span>
              </button>
              <button
                type="button"
                className="btn-primary btn-sm talqin-action-btn"
                onClick={onSkipTurn}
                title="Finished reciting? Continue immediately"
              >
                <span>{currentRep < repeatsPerAyah ? 'Next Repeat' : 'Next Ayah'}</span>
                <FastForward size={13} />
              </button>
            </div>
          ) : (
            reciterId !== 'ar.husary' &&
            onSwitchToTeacherReciter && (
              <button
                type="button"
                className="talqin-teacher-chip"
                onClick={onSwitchToTeacherReciter}
                title="Switch to Sheikh Mahmoud Khalil Al-Husary — widely recommended for learning Tajweed"
              >
                <Sparkles size={12} />
                <span>Use Al-Husary (Teacher pace)</span>
              </button>
            )
          )}
        </div>

        {/* Inline Settings: Repeat Count & Pause Length */}
        <div className="talqin-settings-group">
          <div className="talqin-setting-item">
            <span className="talqin-setting-label">Repeats</span>
            <div className="segmented-control" role="group" aria-label="Repetitions per ayah">
              {REPEAT_COUNTS.map((count) => (
                <button
                  key={count}
                  type="button"
                  className={`seg-btn ${repeatsPerAyah === count ? 'seg-btn-active' : ''}`}
                  onClick={() => onChangeRepeats(count)}
                  aria-pressed={repeatsPerAyah === count}
                >
                  {count}×
                </button>
              ))}
            </div>
          </div>

          <div className="talqin-setting-item">
            <span className="talqin-setting-label">Your Turn Pause</span>
            <div className="segmented-control" role="group" aria-label="Your turn pause length">
              {PAUSE_MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  className={`seg-btn ${pauseMode === m.value ? 'seg-btn-active' : ''}`}
                  onClick={() => onChangePauseMode(m.value)}
                  aria-pressed={pauseMode === m.value}
                  title={m.title}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Live countdown progress bar during "Your Turn" pause */}
      {isYourTurn && (
        <div className="talqin-progress-track" aria-hidden="true">
          <div className="talqin-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
      )}
    </div>
  );
};
