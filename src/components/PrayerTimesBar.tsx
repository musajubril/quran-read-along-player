import React from 'react';
import { Clock, Compass, LocateFixed, MapPin, Moon, RotateCcw, Sun } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FARD_PRAYERS } from '../data/sunnahRoutines';
import {
  formatPrayerClock,
  PRAYER_METHOD_OPTIONS,
  type FardPrayerId,
  type PrayerMethodId,
  type PrayerScheduleSnapshot,
} from '../services/prayerTimes';

interface PrayerTimesBarProps {
  schedule: PrayerScheduleSnapshot;
  isLocating: boolean;
  locationError: string | null;
  onRequestGps: () => void;
  onResetLocation: () => void;
  onChangeMethod: (method: PrayerMethodId) => void;
}

export const PrayerTimesBar: React.FC<PrayerTimesBarProps> = ({
  schedule,
  isLocating,
  locationError,
  onRequestGps,
  onResetLocation,
  onChangeMethod,
}) => {
  const timeByPrayer: Record<FardPrayerId, Date> = {
    fajr: schedule.fajr,
    dhuhr: schedule.dhuhr,
    asr: schedule.asr,
    maghrib: schedule.maghrib,
    isha: schedule.isha,
  };

  return (
    <section className="prayer-bar-card" aria-label="Local Prayer Times & Active Window">
      <div className="prayer-bar-top">
        <div className="prayer-bar-status">
          <span
            className={`prayer-period-pill ${
              schedule.isNightWindow ? 'prayer-period-night' : 'prayer-period-day'
            }`}
          >
            {schedule.isNightWindow ? <Moon size={13} /> : <Sun size={13} />}
            <span>{schedule.currentPeriodLabel}</span>
          </span>

          <span className="prayer-loc-badge" title="Prayer times calculated offline for this location">
            <MapPin size={12} />
            <span>
              {schedule.location.label}
              {schedule.location.source === 'timezone' ? ' (Auto)' : ''}
            </span>
          </span>

          {!schedule.isNightWindow && (
            <span className="prayer-next-hint">
              <Clock size={12} />
              <span>Next: Night Sunnah at Maghrib ({schedule.maghribTimeLabel})</span>
            </span>
          )}
        </div>

        <div className="prayer-bar-controls">
          <Select
            value={schedule.location.method}
            onValueChange={(v) => onChangeMethod(v as PrayerMethodId)}
          >
            <SelectTrigger
              size="sm"
              className="w-[215px] bg-secondary border-border text-foreground font-semibold"
              aria-label="Prayer Time Calculation Method"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Compass size={13} className="shrink-0 text-muted-foreground" />
                <SelectValue placeholder="Calculation Method" />
              </span>
            </SelectTrigger>
            <SelectContent align="end">
              {PRAYER_METHOD_OPTIONS.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={onRequestGps}
            disabled={isLocating}
            title="Use your device's exact GPS coordinates for local Fajr and Maghrib times"
          >
            <LocateFixed size={14} />
            <span>{isLocating ? 'Locating…' : schedule.location.source === 'gps' ? 'Refresh GPS' : 'Use GPS'}</span>
          </button>

          {schedule.location.source === 'gps' && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={onResetLocation}
              title="Reset to automatic timezone location"
            >
              <RotateCcw size={13} />
            </button>
          )}
        </div>
      </div>

      {locationError && (
        <p className="prayer-loc-error" role="status">
          {locationError}
        </p>
      )}

      <div className="prayer-times-strip" role="list" aria-label="Today's 5 obligatory prayer times">
        {FARD_PRAYERS.map((p) => {
          const isCurrent = schedule.currentFardPrayer === p.id;
          const hasArrived = schedule.arrivedFardPrayers.includes(p.id);
          return (
            <div
              key={p.id}
              role="listitem"
              className={`prayer-slot ${isCurrent ? 'prayer-slot-active' : ''} ${
                hasArrived && !isCurrent ? 'prayer-slot-passed' : ''
              }`}
            >
              <span className="prayer-slot-name">{p.label}</span>
              <span className="prayer-slot-time">{formatPrayerClock(timeByPrayer[p.id])}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
};
