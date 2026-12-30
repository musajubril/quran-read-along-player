import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Sparkles,
} from 'lucide-react';
import { FARD_PRAYERS } from '../data/sunnahRoutines';
import {
  formatPrayerClock,
  type FardPrayerId,
  type PrayerScheduleSnapshot,
} from '../services/prayerTimes';
import type {
  FardPrayerLogEntry,
  PrayerOnTimeWindowMinutes,
} from '../storage/dashboardStore';

interface FiveDailyPrayersCardProps {
  schedule: PrayerScheduleSnapshot;
  fardPrayers: Partial<Record<FardPrayerId, FardPrayerLogEntry>>;
  postFardAdhkarCompleted: FardPrayerId[];
  windowMinutes: PrayerOnTimeWindowMinutes;
  prayerStreakDaysCurrent: number;
  prayerStreakDaysLongest: number;
  prayerOnTimeConsecutive: number;
  prayersOnTimeToday: number;
  prayerStreakBrokenToday: boolean;
  onTogglePrayer: (prayerId: FardPrayerId, startTime: Date) => void;
  onChangeWindowMinutes: (minutes: PrayerOnTimeWindowMinutes) => void;
  onOpenPostFardAdhkar: (prayerId: FardPrayerId) => void;
}

function formatRemainingCountdown(ms: number): string {
  const totalMin = Math.max(1, Math.ceil(ms / 60000));
  if (totalMin >= 60) {
    const hrs = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    return mins > 0 ? `${hrs}h ${mins}m left` : `${hrs}h left`;
  }
  return `${totalMin}m left`;
}

export const FiveDailyPrayersCard: React.FC<FiveDailyPrayersCardProps> = ({
  schedule,
  fardPrayers,
  postFardAdhkarCompleted,
  windowMinutes,
  prayerStreakDaysCurrent,
  prayerStreakDaysLongest,
  prayerOnTimeConsecutive,
  prayersOnTimeToday,
  prayerStreakBrokenToday,
  onTogglePrayer,
  onChangeWindowMinutes,
  onOpenPostFardAdhkar,
}) => {
  const nowMs = schedule.now.getTime();
  const windowMs = windowMinutes * 60 * 1000;

  const startTimeByPrayer: Record<FardPrayerId, Date> = {
    fajr: schedule.fajr,
    dhuhr: schedule.dhuhr,
    asr: schedule.asr,
    maghrib: schedule.maghrib,
    isha: schedule.isha,
  };

  return (
    <section className="fard-tracker-section" aria-label="5 Daily Fard Prayers Tracker">
      <div className="fard-tracker-header">
        <div>
          <div className="fard-tracker-eyebrow">
            <Flame size={13} />
            <span>
              5 Daily Prayers · Strict {windowMinutes === 60 ? '1 hr' : '1.5 hr'} On-Time Window
            </span>
          </div>
          <h2 className="section-heading">Daily Salat & On-Time Streak</h2>
          <p className="section-subheading">
            Log each obligatory prayer within{' '}
            <strong>{windowMinutes === 60 ? '1 hour' : '1.5 hours'}</strong> of adhan to protect
            your on-time streak, then jump straight into your Post-Prayer Adhkar.
          </p>
        </div>

        <div className="fard-tracker-controls">
          <div className="fard-streak-pill" title="Consecutive on-time prayers & full days">
            <Flame size={14} />
            <span>
              <strong>{prayerOnTimeConsecutive}</strong> on-time in a row ·{' '}
              <strong>{prayerStreakDaysCurrent}d</strong> streak
              {prayerStreakDaysLongest > 0 ? ` (Best ${prayerStreakDaysLongest}d)` : ''}
            </span>
          </div>

          <div
            className="segmented-control"
            role="group"
            aria-label="On-time prayer streak window"
          >
            <button
              type="button"
              className={`seg-btn ${windowMinutes === 60 ? 'seg-btn-active' : ''}`}
              onClick={() => onChangeWindowMinutes(60)}
            >
              1 hr
            </button>
            <button
              type="button"
              className={`seg-btn ${windowMinutes === 90 ? 'seg-btn-active' : ''}`}
              onClick={() => onChangeWindowMinutes(90)}
            >
              1.5 hrs
            </button>
          </div>
        </div>
      </div>

      {prayerStreakBrokenToday && (
        <div className="fard-broken-banner" role="status">
          <AlertTriangle size={15} />
          <span>
            An earlier prayer passed the {windowMinutes === 60 ? '1-hour' : '1.5-hour'} on-time
            window today, resetting your on-time streak. Log any missed prayer honestly and
            rebuild starting with your next Salat!
          </span>
        </div>
      )}

      <div className="fard-prayers-grid">
        {FARD_PRAYERS.map((prayer) => {
          const start = startTimeByPrayer[prayer.id];
          const startMs = start.getTime();
          const deadlineMs = startMs + windowMs;
          const entry = fardPrayers[prayer.id];
          const adhkarDone = postFardAdhkarCompleted.includes(prayer.id);

          const isUpcoming = nowMs < startMs;
          const isInWindow = nowMs >= startMs && nowMs <= deadlineMs;
          const isExpired = nowMs > deadlineMs;

          let cardStateClass = 'fard-card-upcoming';
          if (entry?.status === 'on-time') cardStateClass = 'fard-card-ontime';
          else if (entry?.status === 'late') cardStateClass = 'fard-card-late';
          else if (isInWindow) cardStateClass = 'fard-card-active';
          else if (isExpired) cardStateClass = 'fard-card-missed';

          return (
            <article key={prayer.id} className={`fard-prayer-card ${cardStateClass}`}>
              <div className="fard-card-top">
                <div className="fard-card-names">
                  <span className="fard-card-en">{prayer.label}</span>
                  <span className="fard-card-ar" dir="rtl" lang="ar">
                    {prayer.arabic}
                  </span>
                </div>
                <span className="fard-card-clock">{formatPrayerClock(start)}</span>
              </div>

              <div className="fard-card-status-row">
                {entry?.status === 'on-time' ? (
                  <span className="fard-status-badge fard-badge-ontime">
                    <CheckCircle2 size={12} /> On time (+{entry.minutesAfterStart}m)
                  </span>
                ) : entry?.status === 'late' ? (
                  <span className="fard-status-badge fard-badge-late">
                    <Clock size={12} /> Logged late (+{entry.minutesAfterStart}m)
                  </span>
                ) : isInWindow ? (
                  <span className="fard-status-badge fard-badge-active">
                    <Clock size={12} /> {formatRemainingCountdown(deadlineMs - nowMs)}
                  </span>
                ) : isExpired ? (
                  <span className="fard-status-badge fard-badge-missed">
                    <AlertTriangle size={12} /> Window passed
                  </span>
                ) : (
                  <span className="fard-status-badge fard-badge-upcoming">
                    Upcoming
                  </span>
                )}
              </div>

              <div className="fard-card-actions">
                <button
                  type="button"
                  disabled={isUpcoming}
                  className={`fard-log-btn ${
                    entry?.status === 'on-time'
                      ? 'fard-log-btn-ontime'
                      : entry?.status === 'late'
                        ? 'fard-log-btn-late'
                        : isInWindow
                          ? 'fard-log-btn-primary'
                          : 'fard-log-btn-secondary'
                  }`}
                  onClick={() => onTogglePrayer(prayer.id, start)}
                >
                  {entry ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                  <span>
                    {entry
                      ? entry.status === 'on-time'
                        ? 'Prayed On Time'
                        : 'Prayed (Late)'
                      : isUpcoming
                        ? 'Not Yet'
                        : isInWindow
                          ? 'Mark Prayed'
                          : 'Log Late'}
                  </span>
                </button>

                {!isUpcoming && (
                  <button
                    type="button"
                    className={`fard-adhkar-btn ${adhkarDone ? 'fard-adhkar-done' : ''}`}
                    onClick={() => onOpenPostFardAdhkar(prayer.id)}
                    title={`Open complete Post-${prayer.label} Adhkar & Duas`}
                  >
                    <Sparkles size={12} />
                    <span>{adhkarDone ? 'Adhkar ✓' : 'Post-Salat Adhkar'}</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className="fard-tracker-footer">
        <span>
          Today: <strong>{prayersOnTimeToday}/5</strong> prayers logged on time
        </span>
        <span className="fard-footer-note">
          Window closes {windowMinutes === 60 ? '60' : '90'} min after each adhan
        </span>
      </div>
    </section>
  );
};
