import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Home,
  Play,
  Plus,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  buildFardKursiRoutine,
  buildFardQulsRoutine,
  FARD_PRAYERS,
  getActiveTimedDailyRoutines,
  getFardKursiId,
  getFardQulsId,
  TIMED_DAILY_ROUTINES,
  type SunnahRoutineSpec,
} from '../data/sunnahRoutines';
import {
  formatPrayerClock,
  type FardPrayerId,
  type PrayerScheduleSnapshot,
} from '../services/prayerTimes';
import { formatHasanat, HASANAT_PER_LETTER } from '../utils/hasanat';

interface DailySunnahSectionProps {
  schedule: PrayerScheduleSnapshot;
  completedIds: string[];
  repeatsById: Record<string, number>;
  postFardAdhkarCompleted: FardPrayerId[];
  onToggleDailyRoutine: (routineId: string) => void;
  onIncrementDailyRoutine: (routineId: string) => void;
  onOpenDailyReader: (routine: SunnahRoutineSpec) => void;
  onOpenPostFardAdhkar: (prayerId: FardPrayerId) => void;
}

export const DailySunnahSection: React.FC<DailySunnahSectionProps> = ({
  schedule,
  completedIds,
  repeatsById,
  postFardAdhkarCompleted,
  onToggleDailyRoutine,
  onIncrementDailyRoutine,
  onOpenDailyReader,
  onOpenPostFardAdhkar,
}) => {
  const [selectedPrayer, setSelectedPrayer] = useState<FardPrayerId>(
    schedule.currentFardPrayer
  );

  // Follow local prayer changes automatically when a new prayer period begins
  useEffect(() => {
    setSelectedPrayer(schedule.currentFardPrayer);
  }, [schedule.currentFardPrayer]);

  const activeTimedRoutines = getActiveTimedDailyRoutines(schedule);
  const ikhlas10 = TIMED_DAILY_ROUTINES['daily-ikhlas-10'];
  const ikhlas10Count = repeatsById[ikhlas10.id] ?? 0;
  const ikhlas10Done = completedIds.includes(ikhlas10.id);

  const selectedKursi = buildFardKursiRoutine(selectedPrayer);
  const selectedQuls = buildFardQulsRoutine(selectedPrayer);

  const timeByPrayer: Record<FardPrayerId, Date> = {
    fajr: schedule.fajr,
    dhuhr: schedule.dhuhr,
    asr: schedule.asr,
    maghrib: schedule.maghrib,
    isha: schedule.isha,
  };

  const completedPrayersCount = FARD_PRAYERS.filter(
    (p) =>
      completedIds.includes(getFardKursiId(p.id)) &&
      completedIds.includes(getFardQulsId(p.id))
  ).length;

  const renderRoutineCard = (item: SunnahRoutineSpec) => {
    const isDone = completedIds.includes(item.id);
    const reps = repeatsById[item.id] ?? 0;
    const estHasanat = item.estimatedLetters * item.recommendedRepeats * HASANAT_PER_LETTER;

    return (
      <article
        key={item.id}
        className={`night-item-card ${isDone ? 'night-item-done' : ''}`}
      >
        <div className="night-item-top">
          <button
            type="button"
            className="surah-check-btn"
            onClick={() => onToggleDailyRoutine(item.id)}
            title={isDone ? 'Mark as unread for today' : 'Mark as recited today (+Hasanat)'}
            aria-label={isDone ? `Unmark ${item.title}` : `Mark ${item.title} completed`}
          >
            {isDone ? (
              <CheckCircle2 size={20} className="icon-done" />
            ) : (
              <Circle size={20} className="icon-undone" />
            )}
          </button>

          <div className="night-item-meta">
            <div className="night-item-title-row">
              <h3 className="night-item-title">{item.title}</h3>
              <span className="night-item-arabic" dir="rtl" lang="ar">
                {item.arabicTitle}
              </span>
            </div>

            <div className="night-item-badges">
              <span className="surah-badge">{item.referenceLabel}</span>
              <span className="night-hasanat-pill">
                +{formatHasanat(estHasanat)} Hasanat
              </span>
              {item.recommendedRepeats > 1 && (
                <span className="night-repeat-pill">
                  {reps}/{item.recommendedRepeats}×
                </span>
              )}
              <span className="routine-when-pill">
                <Clock size={11} /> {item.whenLabel}
              </span>
            </div>

            <p className="night-item-virtue">{item.virtueNote}</p>
          </div>

          <button
            type="button"
            className="btn-secondary btn-sm night-read-btn"
            onClick={() => onOpenDailyReader(item)}
          >
            <Play size={13} fill="currentColor" />
            <span>Read</span>
          </button>
        </div>
      </article>
    );
  };

  return (
    <section className="daily-sunnah-section" aria-label="Daily Sunnah Routines">
      <div className="night-sunnah-header">
        <div>
          <div className="daily-eyebrow">
            <Sun size={13} />
            <span>Daily Sunnah Routines · {schedule.currentPeriodLabel}</span>
          </div>
          <h2 className="section-heading">Timed Recitations & Post-Prayer Adhkar</h2>
          <p className="section-subheading">
            Automatically adapts to your local prayer times so the right Sunnah verses appear at the
            right time of day.
          </p>
        </div>

        <span className="completed-pill">
          <Sparkles size={13} /> {completedPrayersCount}/5 Fard Prayers Done
        </span>
      </div>

      {/* Block A: Time-Sensitive Routines Active Right Now */}
      {activeTimedRoutines.length > 0 && (
        <div className="daily-subblock">
          <div className="daily-subblock-header">
            <h3 className="daily-subblock-title">Active For This Time Window</h3>
            <span className="daily-subblock-meta">
              {activeTimedRoutines.filter((r) => completedIds.includes(r.id)).length}/
              {activeTimedRoutines.length} completed
            </span>
          </div>
          <div className="night-sunnah-grid">
            {activeTimedRoutines.map(renderRoutineCard)}
          </div>
        </div>
      )}

      {/* Block B: After Every Obligatory (Fard) Prayer */}
      <div className="daily-subblock">
        <div className="daily-subblock-header">
          <div>
            <h3 className="daily-subblock-title">After Every Obligatory (Fard) Prayer</h3>
            <span className="daily-subblock-meta">
              Complete Prophetic Adhkar (Istighfar · Tasbih 33/33/33 · Duas · Ayat al-Kursi · Three Quls)
            </span>
          </div>

          <button
            type="button"
            className="btn-primary btn-sm"
            onClick={() => onOpenPostFardAdhkar(selectedPrayer)}
          >
            <Sparkles size={14} />
            <span>
              {postFardAdhkarCompleted.includes(selectedPrayer)
                ? `Post-${FARD_PRAYERS.find((p) => p.id === selectedPrayer)?.label} Adhkar ✓`
                : `Full Post-${FARD_PRAYERS.find((p) => p.id === selectedPrayer)?.label} Adhkar`}
            </span>
          </button>
        </div>

        <div className="fard-prayer-tabs" role="tablist" aria-label="Select obligatory prayer">
          {FARD_PRAYERS.map((p) => {
            const kursiDone = completedIds.includes(getFardKursiId(p.id));
            const qulsDone = completedIds.includes(getFardQulsId(p.id));
            const bothDone = kursiDone && qulsDone;
            const isSelected = selectedPrayer === p.id;
            const isCurrent = schedule.currentFardPrayer === p.id;
            const hasArrived =
              schedule.arrivedFardPrayers.includes(p.id) ||
              (schedule.isNightWindow && p.id === 'isha');

            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`fard-tab-btn ${isSelected ? 'fard-tab-active' : ''} ${
                  bothDone ? 'fard-tab-done' : ''
                } ${!hasArrived ? 'fard-tab-upcoming' : ''}`}
                onClick={() => setSelectedPrayer(p.id)}
              >
                <span className="fard-tab-top">
                  {bothDone && <CheckCircle2 size={13} />}
                  <span>{p.label}</span>
                  {isCurrent && <span className="fard-now-dot" title="Current prayer window" />}
                </span>
                <span className="fard-tab-time">{formatPrayerClock(timeByPrayer[p.id])}</span>
              </button>
            );
          })}
        </div>

        <div className="night-sunnah-grid">
          {renderRoutineCard(selectedKursi)}
          {renderRoutineCard(selectedQuls)}
        </div>
      </div>

      {/* Block C: Anytime During the Day — Surah Al-Ikhlas × 10 */}
      <div className="daily-subblock">
        <div className="daily-subblock-header">
          <h3 className="daily-subblock-title">Anytime Today</h3>
          <span className="daily-subblock-meta">House in Paradise Sunnah</span>
        </div>

        <article className={`ikhlas10-card ${ikhlas10Done ? 'night-item-done' : ''}`}>
          <div className="ikhlas10-main">
            <div className="ikhlas10-icon" aria-hidden="true">
              <Home size={20} />
            </div>

            <div className="ikhlas10-body">
              <div className="night-item-title-row">
                <h3 className="night-item-title">{ikhlas10.title}</h3>
                <span className="night-item-arabic" dir="rtl" lang="ar">
                  {ikhlas10.arabicTitle}
                </span>
              </div>

              <div className="night-item-badges">
                <span className="surah-badge">{ikhlas10.referenceLabel}</span>
                <span className="night-hasanat-pill">
                  +{formatHasanat(ikhlas10.estimatedLetters * 10 * HASANAT_PER_LETTER)} Hasanat
                </span>
                <span className="night-repeat-pill">{ikhlas10Count}/10×</span>
                {ikhlas10Done && (
                  <span className="completed-pill">
                    <CheckCircle2 size={12} /> Completed Today
                  </span>
                )}
              </div>

              <p className="night-item-virtue">{ikhlas10.virtueNote}</p>

              <div className="ikhlas10-progress-row">
                <div className="progress-track progress-track-xs">
                  <div
                    className="progress-fill progress-fill-emerald"
                    style={{ width: `${Math.min(100, (ikhlas10Count / 10) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="ikhlas10-actions">
            <button
              type="button"
              className="btn-primary btn-sm"
              disabled={ikhlas10Count >= 10}
              onClick={() => onIncrementDailyRoutine(ikhlas10.id)}
              title="Count 1 recitation of Surah Al-Ikhlas (+470 Hasanat)"
            >
              <Plus size={14} />
              <span>{ikhlas10Count >= 10 ? '10/10 Done' : `+1 (${ikhlas10Count}/10)`}</span>
            </button>

            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => onOpenDailyReader(ikhlas10)}
            >
              <Play size={13} fill="currentColor" />
              <span>Read 10×</span>
            </button>
          </div>
        </article>
      </div>
    </section>
  );
};
