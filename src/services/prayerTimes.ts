import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule,
  PrayerTimes,
} from 'adhan';
import { addDaysToDateKey, getLocalDateKey } from '../utils/hasanat';

export type FardPrayerId = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type PrayerMethodId =
  | 'MuslimWorldLeague'
  | 'Egyptian'
  | 'UmmAlQura'
  | 'NorthAmerica'
  | 'Karachi'
  | 'Dubai'
  | 'MoonsightingCommittee'
  | 'Singapore'
  | 'Turkey'
  | 'Qatar'
  | 'Kuwait';

export interface PrayerLocationConfig {
  latitude: number;
  longitude: number;
  label: string;
  source: 'gps' | 'timezone';
  method: PrayerMethodId;
}

export interface PrayerScheduleSnapshot {
  now: Date;
  location: PrayerLocationConfig;
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
  /** Strictly true between local Maghrib and local Fajr (handles before & after midnight) */
  isNightWindow: boolean;
  /** Strictly true between Thursday local Maghrib and Friday local Maghrib */
  isJumuahWindow: boolean;
  /** Upon waking / early morning (90m before Fajr until Dhuhr): Last 10 verses of Al-Imran */
  isWakingMorningWindow: boolean;
  /** Fajr Sunnah rak'ahs window (60m before Fajr until 60m after Sunrise): Al-Kafirun & Al-Ikhlas */
  isFajrSunnahWindow: boolean;
  /** Morning Adhkar window (Fajr until Dhuhr): Three Quls x3 */
  isMorningQulsWindow: boolean;
  /** Evening Adhkar window (Asr until midnight): Three Quls x3 */
  isEveningQulsWindow: boolean;
  /** Maghrib Sunnah rak'ahs window (Maghrib until Isha): Al-Kafirun & Al-Ikhlas */
  isMaghribSunnahWindow: boolean;
  /** Obligatory prayers whose local time has already entered today */
  arrivedFardPrayers: FardPrayerId[];
  /** Currently active obligatory prayer period */
  currentFardPrayer: FardPrayerId;
  /** Human-readable active prayer period name */
  currentPeriodLabel: string;
  /** Formatted local Maghrib time for the daytime "Next: Night Sunnah" schedule hint */
  maghribTimeLabel: string;
  /** Formatted local Fajr time */
  fajrTimeLabel: string;
  /** Canonical Friday YYYY-MM-DD key for the active or most recent Jumu'ah week */
  jumuahWeekKey: string;
  /** Next Jumu'ah window hint when outside Thursday Maghrib -> Friday Maghrib */
  nextJumuahLabel: string;
}

export const PRAYER_METHOD_OPTIONS: Array<{ id: PrayerMethodId; label: string }> = [
  { id: 'MuslimWorldLeague', label: 'Muslim World League (Global)' },
  { id: 'Egyptian', label: 'Egyptian General Authority (Africa)' },
  { id: 'UmmAlQura', label: 'Umm al-Qura (Makkah / Saudi)' },
  { id: 'NorthAmerica', label: 'ISNA (North America)' },
  { id: 'Karachi', label: 'University of Karachi (South Asia)' },
  { id: 'Dubai', label: 'Dubai / UAE' },
  { id: 'MoonsightingCommittee', label: 'Moonsighting Committee (UK / High Lat)' },
  { id: 'Singapore', label: 'MUIS (Singapore / SE Asia)' },
  { id: 'Turkey', label: 'Diyanet (Turkey)' },
  { id: 'Qatar', label: 'Qatar' },
  { id: 'Kuwait', label: 'Kuwait' },
];

const PRAYER_LOC_STORAGE_KEY = 'quran_prayer_location_v1';

interface TimezoneCityPreset {
  lat: number;
  lng: number;
  label: string;
  method: PrayerMethodId;
}

/**
 * Lightweight zero-dependency IANA timezone -> approximate city coordinates table
 * so prayer times work accurately worldwide on first load, 100% offline.
 */
const TIMEZONE_CITY_MAP: Record<string, TimezoneCityPreset> = {
  // Africa
  'Africa/Lagos': { lat: 6.5244, lng: 3.3792, label: 'Lagos', method: 'Egyptian' },
  'Africa/Accra': { lat: 5.6037, lng: -0.187, label: 'Accra', method: 'Egyptian' },
  'Africa/Cairo': { lat: 30.0444, lng: 31.2357, label: 'Cairo', method: 'Egyptian' },
  'Africa/Johannesburg': { lat: -26.2041, lng: 28.0473, label: 'Johannesburg', method: 'Egyptian' },
  'Africa/Nairobi': { lat: -1.2921, lng: 36.8219, label: 'Nairobi', method: 'Egyptian' },
  'Africa/Casablanca': { lat: 33.5731, lng: -7.5898, label: 'Casablanca', method: 'MuslimWorldLeague' },
  'Africa/Algiers': { lat: 36.7538, lng: 3.0588, label: 'Algiers', method: 'Egyptian' },
  'Africa/Tunis': { lat: 36.8065, lng: 10.1815, label: 'Tunis', method: 'Egyptian' },
  'Africa/Khartoum': { lat: 15.5007, lng: 32.5599, label: 'Khartoum', method: 'Egyptian' },
  'Africa/Addis_Ababa': { lat: 8.9806, lng: 38.7578, label: 'Addis Ababa', method: 'Egyptian' },
  'Africa/Dakar': { lat: 14.7167, lng: -17.4677, label: 'Dakar', method: 'Egyptian' },
  'Africa/Abidjan': { lat: 5.36, lng: -4.0083, label: 'Abidjan', method: 'Egyptian' },
  'Africa/Dar_es_Salaam': { lat: -6.7924, lng: 39.2083, label: 'Dar es Salaam', method: 'Egyptian' },
  'Africa/Kampala': { lat: 0.3476, lng: 32.5825, label: 'Kampala', method: 'Egyptian' },
  'Africa/Tripoli': { lat: 32.8872, lng: 13.1913, label: 'Tripoli', method: 'Egyptian' },
  // Middle East
  'Asia/Riyadh': { lat: 24.7136, lng: 46.6753, label: 'Riyadh', method: 'UmmAlQura' },
  'Asia/Dubai': { lat: 25.2048, lng: 55.2708, label: 'Dubai', method: 'Dubai' },
  'Asia/Qatar': { lat: 25.2854, lng: 51.531, label: 'Doha', method: 'Qatar' },
  'Asia/Kuwait': { lat: 29.3759, lng: 47.9774, label: 'Kuwait City', method: 'Kuwait' },
  'Asia/Bahrain': { lat: 26.2285, lng: 50.586, label: 'Manama', method: 'UmmAlQura' },
  'Asia/Muscat': { lat: 23.588, lng: 58.3829, label: 'Muscat', method: 'UmmAlQura' },
  'Asia/Amman': { lat: 31.9454, lng: 35.9284, label: 'Amman', method: 'MuslimWorldLeague' },
  'Asia/Baghdad': { lat: 33.3152, lng: 44.3661, label: 'Baghdad', method: 'Egyptian' },
  'Asia/Beirut': { lat: 33.8938, lng: 35.5018, label: 'Beirut', method: 'Egyptian' },
  'Asia/Jerusalem': { lat: 31.7683, lng: 35.2137, label: 'Jerusalem', method: 'MuslimWorldLeague' },
  // South & Southeast Asia
  'Asia/Karachi': { lat: 24.8607, lng: 67.0011, label: 'Karachi', method: 'Karachi' },
  'Asia/Kolkata': { lat: 28.6139, lng: 77.209, label: 'New Delhi', method: 'Karachi' },
  'Asia/Calcutta': { lat: 28.6139, lng: 77.209, label: 'New Delhi', method: 'Karachi' },
  'Asia/Dhaka': { lat: 23.8103, lng: 90.4125, label: 'Dhaka', method: 'Karachi' },
  'Asia/Jakarta': { lat: -6.2088, lng: 106.8456, label: 'Jakarta', method: 'Singapore' },
  'Asia/Kuala_Lumpur': { lat: 3.139, lng: 101.6869, label: 'Kuala Lumpur', method: 'Singapore' },
  'Asia/Singapore': { lat: 1.3521, lng: 103.8198, label: 'Singapore', method: 'Singapore' },
  'Asia/Manila': { lat: 14.5995, lng: 120.9842, label: 'Manila', method: 'MuslimWorldLeague' },
  'Asia/Tokyo': { lat: 35.6762, lng: 139.6503, label: 'Tokyo', method: 'MuslimWorldLeague' },
  // Europe
  'Europe/London': { lat: 51.5074, lng: -0.1278, label: 'London', method: 'MoonsightingCommittee' },
  'Europe/Dublin': { lat: 53.3498, lng: -6.2603, label: 'Dublin', method: 'MoonsightingCommittee' },
  'Europe/Paris': { lat: 48.8566, lng: 2.3522, label: 'Paris', method: 'MuslimWorldLeague' },
  'Europe/Berlin': { lat: 52.52, lng: 13.405, label: 'Berlin', method: 'MuslimWorldLeague' },
  'Europe/Amsterdam': { lat: 52.3676, lng: 4.9041, label: 'Amsterdam', method: 'MuslimWorldLeague' },
  'Europe/Brussels': { lat: 50.8503, lng: 4.3517, label: 'Brussels', method: 'MuslimWorldLeague' },
  'Europe/Madrid': { lat: 40.4168, lng: -3.7038, label: 'Madrid', method: 'MuslimWorldLeague' },
  'Europe/Rome': { lat: 41.9028, lng: 12.4964, label: 'Rome', method: 'MuslimWorldLeague' },
  'Europe/Stockholm': { lat: 59.3293, lng: 18.0686, label: 'Stockholm', method: 'MuslimWorldLeague' },
  'Europe/Oslo': { lat: 59.9139, lng: 10.7522, label: 'Oslo', method: 'MuslimWorldLeague' },
  'Europe/Zurich': { lat: 47.3769, lng: 8.5417, label: 'Zurich', method: 'MuslimWorldLeague' },
  'Europe/Istanbul': { lat: 41.0082, lng: 28.9784, label: 'Istanbul', method: 'Turkey' },
  'Europe/Moscow': { lat: 55.7558, lng: 37.6173, label: 'Moscow', method: 'MuslimWorldLeague' },
  // Americas
  'America/New_York': { lat: 40.7128, lng: -74.006, label: 'New York', method: 'NorthAmerica' },
  'America/Toronto': { lat: 43.6532, lng: -79.3832, label: 'Toronto', method: 'NorthAmerica' },
  'America/Detroit': { lat: 42.3314, lng: -83.0458, label: 'Detroit', method: 'NorthAmerica' },
  'America/Chicago': { lat: 41.8781, lng: -87.6298, label: 'Chicago', method: 'NorthAmerica' },
  'America/Denver': { lat: 39.7392, lng: -104.9903, label: 'Denver', method: 'NorthAmerica' },
  'America/Los_Angeles': { lat: 34.0522, lng: -118.2437, label: 'Los Angeles', method: 'NorthAmerica' },
  'America/Vancouver': { lat: 49.2827, lng: -123.1207, label: 'Vancouver', method: 'NorthAmerica' },
  'America/Edmonton': { lat: 53.5461, lng: -113.4938, label: 'Edmonton', method: 'NorthAmerica' },
  'America/Sao_Paulo': { lat: -23.5505, lng: -46.6333, label: 'São Paulo', method: 'MuslimWorldLeague' },
  // Oceania
  'Australia/Sydney': { lat: -33.8688, lng: 151.2093, label: 'Sydney', method: 'MuslimWorldLeague' },
  'Australia/Melbourne': { lat: -37.8136, lng: 144.9631, label: 'Melbourne', method: 'MuslimWorldLeague' },
  'Australia/Perth': { lat: -31.9505, lng: 115.8605, label: 'Perth', method: 'MuslimWorldLeague' },
  'Pacific/Auckland': { lat: -36.8485, lng: 174.7633, label: 'Auckland', method: 'MuslimWorldLeague' },
};

export function inferDefaultPrayerLocation(): PrayerLocationConfig {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  const preset = TIMEZONE_CITY_MAP[tz];
  if (preset) {
    return {
      latitude: preset.lat,
      longitude: preset.lng,
      label: preset.label,
      source: 'timezone',
      method: preset.method,
    };
  }

  // Fallback from UTC offset + friendly city name extracted from IANA zone
  const offsetHours = -(new Date().getTimezoneOffset() / 60);
  const approxLng = Math.max(-180, Math.min(180, offsetHours * 15));
  const zoneCity = tz.includes('/')
    ? tz.split('/').pop()?.replace(/_/g, ' ') || 'Local Timezone'
    : 'Local Timezone';

  let defaultMethod: PrayerMethodId = 'MuslimWorldLeague';
  if (tz.startsWith('America/')) defaultMethod = 'NorthAmerica';
  else if (tz.startsWith('Africa/')) defaultMethod = 'Egyptian';

  return {
    latitude: 21.4225,
    longitude: approxLng,
    label: zoneCity,
    source: 'timezone',
    method: defaultMethod,
  };
}

export function loadPrayerLocationConfig(): PrayerLocationConfig {
  try {
    const raw = localStorage.getItem(PRAYER_LOC_STORAGE_KEY);
    if (!raw) return inferDefaultPrayerLocation();
    const parsed = JSON.parse(raw) as Partial<PrayerLocationConfig>;
    if (
      typeof parsed.latitude === 'number' &&
      Number.isFinite(parsed.latitude) &&
      typeof parsed.longitude === 'number' &&
      Number.isFinite(parsed.longitude)
    ) {
      const validMethod = PRAYER_METHOD_OPTIONS.some((m) => m.id === parsed.method)
        ? (parsed.method as PrayerMethodId)
        : inferDefaultPrayerLocation().method;
      return {
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        label:
          typeof parsed.label === 'string' && parsed.label.trim()
            ? parsed.label
            : 'Saved Location',
        source: parsed.source === 'gps' ? 'gps' : 'timezone',
        method: validMethod,
      };
    }
    return inferDefaultPrayerLocation();
  } catch {
    return inferDefaultPrayerLocation();
  }
}

export function savePrayerLocationConfig(config: PrayerLocationConfig): void {
  try {
    localStorage.setItem(PRAYER_LOC_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}

export function clearSavedPrayerLocation(): PrayerLocationConfig {
  try {
    localStorage.removeItem(PRAYER_LOC_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return inferDefaultPrayerLocation();
}

function resolveCalculationParams(method: PrayerMethodId, latitude: number) {
  const params = CalculationMethod[method]();
  if (Math.abs(latitude) >= 48) {
    params.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
  }
  return params;
}

export function formatPrayerClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/**
 * Returns the canonical Friday YYYY-MM-DD key for tracking the Weekly Jumu'ah routine.
 * - Thursday >= Maghrib -> tomorrow's Friday date key (Jumu'ah night has begun!)
 * - Friday < Maghrib    -> today's Friday date key
 * - Any other day       -> the most recent Friday date key (so streaks stay accurate all week)
 */
export function getJumuahWeekKey(now: Date, todayMaghrib: Date): string {
  const todayKey = getLocalDateKey(now);
  const dow = now.getDay(); // 0=Sun .. 4=Thu, 5=Fri, 6=Sat

  if (dow === 4 && now >= todayMaghrib) {
    return addDaysToDateKey(todayKey, 1); // Tomorrow is Friday!
  }
  if (dow === 5) {
    return todayKey;
  }
  // Most recent Friday: Sat(6)->-1, Sun(0)->-2, Mon(1)->-3, Tue(2)->-4, Wed(3)->-5, Thu(4 before Maghrib)->-6
  const daysSinceFriday = (dow - 5 + 7) % 7;
  return addDaysToDateKey(todayKey, -daysSinceFriday);
}

/**
 * Computes today's local Islamic prayer times and active Sunnah routine windows
 * strictly using the user's coordinates and local clock.
 */
export function computePrayerSchedule(
  location: PrayerLocationConfig,
  now: Date = new Date()
): PrayerScheduleSnapshot {
  const coords = new Coordinates(location.latitude, location.longitude);
  const params = resolveCalculationParams(location.method, location.latitude);
  const pt = new PrayerTimes(coords, now, params);

  const nowMs = now.getTime();
  const fajrMs = pt.fajr.getTime();
  const sunriseMs = pt.sunrise.getTime();
  const dhuhrMs = pt.dhuhr.getTime();
  const asrMs = pt.asr.getTime();
  const maghribMs = pt.maghrib.getTime();
  const ishaMs = pt.isha.getTime();

  // Strict Night Sunnah Window: after local Maghrib until local Fajr
  const isNightWindow = nowMs >= maghribMs || nowMs < fajrMs;

  // Strict Weekly Jumu'ah Window: Thursday after local Maghrib until Friday local Maghrib
  const dow = now.getDay();
  const isJumuahWindow =
    (dow === 4 && nowMs >= maghribMs) || (dow === 5 && nowMs < maghribMs);

  // Daily Sunnah time windows
  const preFajr90Ms = fajrMs - 90 * 60 * 1000;
  const preFajr60Ms = fajrMs - 60 * 60 * 1000;
  const sunrisePlus60Ms = sunriseMs + 60 * 60 * 1000;

  const isWakingMorningWindow = nowMs >= preFajr90Ms && nowMs < dhuhrMs;
  const isFajrSunnahWindow = nowMs >= preFajr60Ms && nowMs < sunrisePlus60Ms;
  const isMorningQulsWindow = nowMs >= fajrMs && nowMs < dhuhrMs;
  const isEveningQulsWindow = nowMs >= asrMs; // Asr through evening/night before midnight
  const isMaghribSunnahWindow = nowMs >= maghribMs && nowMs < ishaMs;

  // Obligatory (Fard) prayers that have entered today
  const arrivedFardPrayers: FardPrayerId[] = [];
  if (nowMs >= fajrMs) arrivedFardPrayers.push('fajr');
  if (nowMs >= dhuhrMs) arrivedFardPrayers.push('dhuhr');
  if (nowMs >= asrMs) arrivedFardPrayers.push('asr');
  if (nowMs >= maghribMs) arrivedFardPrayers.push('maghrib');
  if (nowMs >= ishaMs) arrivedFardPrayers.push('isha');

  let currentFardPrayer: FardPrayerId = 'isha';
  let currentPeriodLabel = 'Night · After Isha';

  if (nowMs >= ishaMs) {
    currentFardPrayer = 'isha';
    currentPeriodLabel = 'Night · After Isha';
  } else if (nowMs >= maghribMs) {
    currentFardPrayer = 'maghrib';
    currentPeriodLabel = 'Evening · After Maghrib';
  } else if (nowMs >= asrMs) {
    currentFardPrayer = 'asr';
    currentPeriodLabel = 'Afternoon · After Asr';
  } else if (nowMs >= dhuhrMs) {
    currentFardPrayer = 'dhuhr';
    currentPeriodLabel = 'Midday · After Dhuhr';
  } else if (nowMs >= fajrMs) {
    currentFardPrayer = 'fajr';
    currentPeriodLabel = nowMs < sunriseMs ? 'Dawn · After Fajr' : 'Morning · After Fajr';
  } else {
    // Between midnight and Fajr -> still night (Isha) window
    currentFardPrayer = 'isha';
    currentPeriodLabel = 'Late Night · Before Fajr';
  }

  // Compute upcoming Thursday Maghrib label for when Jumu'ah is inactive
  const daysUntilThursday = (4 - dow + 7) % 7;
  const nextThuDate = new Date(now);
  nextThuDate.setDate(now.getDate() + (dow === 4 && nowMs >= maghribMs ? 7 : daysUntilThursday));
  const nextThuPt = new PrayerTimes(coords, nextThuDate, params);
  const nextJumuahLabel = `Thu at Maghrib (${formatPrayerClock(nextThuPt.maghrib)})`;

  return {
    now,
    location,
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
    isNightWindow,
    isJumuahWindow,
    isWakingMorningWindow,
    isFajrSunnahWindow,
    isMorningQulsWindow,
    isEveningQulsWindow,
    isMaghribSunnahWindow,
    arrivedFardPrayers,
    currentFardPrayer,
    currentPeriodLabel,
    maghribTimeLabel: formatPrayerClock(pt.maghrib),
    fajrTimeLabel: formatPrayerClock(pt.fajr),
    jumuahWeekKey: getJumuahWeekKey(now, pt.maghrib),
    nextJumuahLabel,
  };
}

export function detectGpsPrayerLocation(
  currentMethod: PrayerMethodId
): Promise<PrayerLocationConfig> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported in this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        const config: PrayerLocationConfig = {
          latitude: lat,
          longitude: lng,
          label: `GPS (${lat >= 0 ? `${lat}°N` : `${Math.abs(lat)}°S`}, ${
            lng >= 0 ? `${lng}°E` : `${Math.abs(lng)}°W`
          })`,
          source: 'gps',
          method: currentMethod,
        };
        savePrayerLocationConfig(config);
        resolve(config);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission denied. Using timezone-based prayer times.'));
        } else {
          reject(new Error('Could not determine exact GPS coordinates right now.'));
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
    );
  });
}
