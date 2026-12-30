import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  clearSavedPrayerLocation,
  computePrayerSchedule,
  detectGpsPrayerLocation,
  loadPrayerLocationConfig,
  savePrayerLocationConfig,
  type PrayerLocationConfig,
  type PrayerMethodId,
  type PrayerScheduleSnapshot,
} from '../services/prayerTimes';

export function usePrayerTimes() {
  const [location, setLocation] = useState<PrayerLocationConfig>(() =>
    loadPrayerLocationConfig()
  );
  const [now, setNow] = useState<Date>(() => new Date());
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Re-evaluate local prayer windows automatically every 30s (and on tab resume)
  useEffect(() => {
    const refreshNow = () => setNow(new Date());
    const interval = window.setInterval(refreshNow, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const schedule: PrayerScheduleSnapshot = useMemo(
    () => computePrayerSchedule(location, now),
    [location, now]
  );

  const setMethod = useCallback((method: PrayerMethodId) => {
    setLocation((prev) => {
      const next: PrayerLocationConfig = { ...prev, method };
      savePrayerLocationConfig(next);
      return next;
    });
  }, []);

  const requestGpsLocation = useCallback(async () => {
    setIsLocating(true);
    setLocationError(null);
    try {
      const detected = await detectGpsPrayerLocation(location.method);
      setLocation(detected);
      setNow(new Date());
    } catch (err) {
      setLocationError(
        err instanceof Error ? err.message : 'Unable to detect GPS location.'
      );
    } finally {
      setIsLocating(false);
    }
  }, [location.method]);

  const resetToAutoLocation = useCallback(() => {
    setLocationError(null);
    const inferred = clearSavedPrayerLocation();
    setLocation(inferred);
    setNow(new Date());
  }, []);

  return {
    schedule,
    location,
    isLocating,
    locationError,
    setMethod,
    requestGpsLocation,
    resetToAutoLocation,
  };
}
