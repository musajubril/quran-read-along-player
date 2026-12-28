import React from 'react';
import {
  Clock,
  FolderKey,
  Gauge,
  Play,
  RotateCcw,
} from 'lucide-react';
import { getResumeTimestamp } from '../storage/progressStore';
import type { LibraryStatus, ReadingProgress } from '../types';
import {
  formatRelativeDate,
  formatRemaining,
  formatTime,
  getProgressPercent,
  parseSurahFilename,
} from '../utils/format';

interface ContinueReadingHeroProps {
  progress: ReadingProgress;
  libraryStatus: LibraryStatus;
  folderName: string | null;
  isBusy: boolean;
  onContinue: () => void;
}

export const ContinueReadingHero: React.FC<ContinueReadingHeroProps> = ({
  progress,
  libraryStatus,
  folderName,
  isBusy,
  onContinue,
}) => {
  const { displayName, numberLabel } = parseSurahFilename(progress.fileName);
  const percent = getProgressPercent(progress.timestamp, progress.duration);
  const resumeFrom = getResumeTimestamp(progress.timestamp);
  const remaining = formatRemaining(progress.timestamp, progress.duration);
  const needsPermission = libraryStatus === 'needs-permission';

  return (
    <section className="hero-card" aria-label="Continue Reading">
      <div className="hero-ornament hero-ornament-tr" aria-hidden="true" />
      <div className="hero-ornament hero-ornament-bl" aria-hidden="true" />

      <div className="hero-content">
        <div className="hero-eyebrow-row">
          <span className="hero-eyebrow">Continue Reading</span>
          <span className="hero-updated">
            Last session {formatRelativeDate(progress.updatedAt)}
          </span>
        </div>

        <div className="hero-main-row">
          <div className="hero-info">
            <div className="hero-title-row">
              {numberLabel && (
                <span className="hero-surah-num">{numberLabel}</span>
              )}
              <h1 className="hero-surah-name">{displayName}</h1>
            </div>

            <div className="hero-meta-pills">
              <span className="meta-pill">
                <Clock size={14} />
                <span>
                  {formatTime(progress.timestamp)}
                  {progress.duration > 0 ? ` / ${formatTime(progress.duration)}` : ''}
                </span>
              </span>

              {progress.timestamp > 3 && (
                <span
                  className="meta-pill meta-pill-soft"
                  title="Automatically rewinds 3 seconds on resume so you catch the recitation rhythm"
                >
                  <RotateCcw size={13} />
                  <span>Resumes at {formatTime(resumeFrom)} (-3s buffer)</span>
                </span>
              )}

              {progress.playbackRate !== 1 && (
                <span className="meta-pill meta-pill-soft">
                  <Gauge size={13} />
                  <span>{progress.playbackRate}x speed</span>
                </span>
              )}
            </div>
          </div>

          <div className="hero-cta-wrap">
            <button
              type="button"
              className="btn-continue"
              onClick={onContinue}
              disabled={isBusy}
            >
              <Play size={20} fill="currentColor" />
              <span>{isBusy ? 'Opening...' : 'Continue Reading'}</span>
            </button>
            {needsPermission && folderName && (
              <span className="hero-permission-note">
                <FolderKey size={13} />
                <span>One click unlocks "{folderName}" and resumes playback</span>
              </span>
            )}
          </div>
        </div>

        {/* Visual Progress Bar */}
        <div className="hero-progress-block">
          <div className="progress-track progress-track-lg">
            <div
              className="progress-fill progress-fill-emerald"
              style={{ width: `${Math.max(percent, progress.timestamp > 0 ? 2 : 0)}%` }}
            />
          </div>
          <div className="hero-progress-labels">
            <span>{Math.round(percent)}% complete</span>
            {remaining && <span>{remaining}</span>}
          </div>
        </div>
      </div>
    </section>
  );
};
