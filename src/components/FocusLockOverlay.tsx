import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Sparkles, Unlock } from 'lucide-react';
import { useWakeLock } from '../hooks/useWakeLock';
import { formatTime } from '../utils/format';

interface FocusLockOverlayProps {
  durationMinutes: number;
  onExit: () => void;
}

export const FocusLockOverlay: React.FC<FocusLockOverlayProps> = ({
  durationMinutes,
  onExit,
}) => {
  const totalSeconds = Math.max(60, durationMinutes * 60);
  const [remainingSeconds, setRemainingSeconds] = useState(totalSeconds);
  const [completed, setCompleted] = useState(false);

  // Keep screen awake for the entire Focus Lock-In session
  useWakeLock(!completed);

  useEffect(() => {
    setRemainingSeconds(totalSeconds);
    setCompleted(false);

    // Attempt fullscreen on session launch
    document.documentElement.requestFullscreen?.().catch(() => {
      // Some browsers restrict fullscreen outside direct click; still runs cleanly
    });

    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setCompleted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }, [totalSeconds]);

  const elapsedPct = Math.min(
    100,
    Math.round(((totalSeconds - remainingSeconds) / totalSeconds) * 100)
  );

  const handleExit = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    onExit();
  };

  return (
    <div className="focus-lock-banner" role="region" aria-label="Active Quran Focus Session">
      <div className="focus-lock-inner">
        <div className="focus-lock-left">
          {completed ? (
            <span className="completed-pill">
              <CheckCircle2 size={14} /> MashaAllah! {durationMinutes}-Min Focus Complete
            </span>
          ) : (
            <span className="focus-lock-pill">
              <Lock size={13} /> Focus Lock-In Active
            </span>
          )}

          <span className="focus-countdown">
            {completed ? '00:00' : formatTime(remainingSeconds)}
          </span>

          <div className="focus-mini-bar">
            <div className="focus-mini-bar-fill" style={{ width: `${elapsedPct}%` }} />
          </div>
        </div>

        <button
          type="button"
          className={completed ? 'btn-continue btn-sm' : 'btn-ghost btn-sm'}
          onClick={handleExit}
        >
          {completed ? <Sparkles size={14} /> : <Unlock size={14} />}
          <span>{completed ? 'Finish & Return' : 'End Focus Session'}</span>
        </button>
      </div>
    </div>
  );
};
