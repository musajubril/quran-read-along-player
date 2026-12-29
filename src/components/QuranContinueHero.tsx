import React from 'react';
import { BookOpen, Gauge, Headphones, Play } from 'lucide-react';
import { getReciterById } from '../services/quranApi';
import type { QuranReadingProgress } from '../types/quran';
import { formatRelativeDate } from '../utils/format';

interface QuranContinueHeroProps {
  progress: QuranReadingProgress;
  onContinue: () => void;
}

export const QuranContinueHero: React.FC<QuranContinueHeroProps> = ({
  progress,
  onContinue,
}) => {
  const reciter = getReciterById(progress.reciterId);
  const percent =
    progress.totalAyahs > 0
      ? Math.min(100, Math.round((progress.ayahNumberInSurah / progress.totalAyahs) * 100))
      : 0;
  const remainingAyahs = Math.max(0, progress.totalAyahs - progress.ayahNumberInSurah);

  return (
    <section className="hero-card" aria-label="Continue Quran Reading">
      <div className="hero-ornament hero-ornament-tr" aria-hidden="true" />
      <div className="hero-ornament hero-ornament-bl" aria-hidden="true" />

      <div className="hero-content">
        <div className="hero-eyebrow-row">
          <span className="hero-eyebrow">Continue Reading · Quran</span>
          <span className="hero-updated">
            Last session {formatRelativeDate(progress.updatedAt)}
          </span>
        </div>

        <div className="hero-main-row">
          <div className="hero-info">
            <div className="hero-title-row">
              <span className="hero-surah-num">
                {String(progress.surahNumber).padStart(3, '0')}
              </span>
              <h1 className="hero-surah-name">{progress.surahEnglishName}</h1>
              {progress.surahArabicName && (
                <span className="hero-surah-arabic" dir="rtl" lang="ar">
                  {progress.surahArabicName}
                </span>
              )}
            </div>

            <div className="hero-meta-pills">
              <span className="meta-pill">
                <BookOpen size={14} />
                <span>
                  Ayah {progress.ayahNumberInSurah} of {progress.totalAyahs}
                </span>
              </span>

              <span className="meta-pill meta-pill-soft">
                <Headphones size={13} />
                <span>{reciter.englishName}</span>
              </span>

              {progress.playbackRate !== 1 && (
                <span className="meta-pill meta-pill-soft">
                  <Gauge size={13} />
                  <span>{progress.playbackRate}x speed</span>
                </span>
              )}
            </div>
          </div>

          <div className="hero-cta-wrap">
            <button type="button" className="btn-continue" onClick={onContinue}>
              <Play size={20} fill="currentColor" />
              <span>Continue Reading</span>
            </button>
          </div>
        </div>

        <div className="hero-progress-block">
          <div className="progress-track progress-track-lg">
            <div
              className="progress-fill progress-fill-emerald"
              style={{ width: `${Math.max(percent, 2)}%` }}
            />
          </div>
          <div className="hero-progress-labels">
            <span>{percent}% through Surah</span>
            <span>
              {remainingAyahs === 0
                ? 'Final ayah'
                : `${remainingAyahs} ${remainingAyahs === 1 ? 'ayah' : 'ayahs'} remaining`}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
