import {
  ALL_NIGHT_SUNNAH_IDS,
  CORE_NIGHT_SUNNAH_IDS,
  getNightSunnahItem,
  type NightSunnahId,
} from '../data/nightSunnah';
import {
  getRequiredWeeklyIds,
  getWeeklyJumuahItem,
  resolveDailyRoutineById,
  type WeeklyGoalPreset,
  type WeeklyJumuahId,
} from '../data/sunnahRoutines';
import type {
  FardPrayerId,
  PrayerScheduleSnapshot,
} from '../services/prayerTimes';
import {
  addDaysToDateKey,
  getLocalDateKey,
  HASANAT_PER_LETTER,
} from '../utils/hasanat';

const DASHBOARD_STORAGE_KEY = 'quran_dashboard_state_v1';

export type NightSunnahGoalPreset = 'core' | 'complete';
export type PrayerOnTimeWindowMinutes = 60 | 90;

export interface FardPrayerLogEntry {
  status: 'on-time' | 'late';
  loggedAt: number;
  /** Whole minutes elapsed since prayer start time when logged */
  minutesAfterStart: number;
}

export const ALL_FARD_PRAYER_IDS: FardPrayerId[] = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

export interface WeeklyJumuahLog {
  /** Canonical Friday YYYY-MM-DD key */
  weekKey: string;
  completedIds: WeeklyJumuahId[];
  goalMet: boolean;
  updatedAt: number;
}

export interface DailyReadingLog {
  /** Local calendar date YYYY-MM-DD */
  date: string;
  lettersRecited: number;
  hasanat: number;
  ayahsRecited: number;
  /** Individual Night Sunnah items completed tonight (with repeat counts for 3x Quls) */
  nightSunnahRepeats: Partial<Record<NightSunnahId, number>>;
  nightSunnahCompletedIds: NightSunnahId[];
  /** True once user finishes all items required by their Night Sunnah goal preset */
  nightSunnahGoalMet: boolean;
  /** Daily Sunnah routines (Post-Fard, Al-Imran, Kafirun/Ikhlas, Morning/Evening Quls, Ikhlas x10) */
  dailyRoutineRepeats?: Record<string, number>;
  dailyRoutineCompletedIds?: string[];
  /** 5 Daily Fard Prayers log with strict on-time vs late status */
  fardPrayers?: Partial<Record<FardPrayerId, FardPrayerLogEntry>>;
  /** Complete Post-Fard Adhkar sessions finished per prayer today */
  postFardAdhkarCompleted?: FardPrayerId[];
  /** Bedtime Duas (Before-Sleep Adhkar) completed tonight */
  bedtimeDuasCompleted?: boolean;
  updatedAt: number;
}

export interface DashboardProfile {
  displayName: string;
  dailyHasanatGoal: number;
  nightGoalPreset: NightSunnahGoalPreset;
  weeklyGoalPreset: WeeklyGoalPreset;
  /** Allowed minutes after adhan to count a Fard prayer as on-time (60 = 1h, 90 = 1.5h) */
  prayerWindowMinutes: PrayerOnTimeWindowMinutes;
  countRepeatedRecitations: boolean;
}

export interface DashboardState {
  profile: DashboardProfile;
  logsByDate: Record<string, DailyReadingLog>;
  weeklyLogsByWeekKey: Record<string, WeeklyJumuahLog>;
}

export interface CalendarDayCell {
  date: string;
  dayOfMonth: number;
  weekdayShort: string;
  hasanat: number;
  letters: number;
  ayahs: number;
  nightSunnahMet: boolean;
  status: 'completed' | 'missed' | 'today-pending' | 'before-start';
}

export interface DashboardMetrics {
  todayKey: string;
  todayHasanat: number;
  todayLetters: number;
  todayAyahs: number;
  todayGoalPercent: number;
  weekHasanat: number;
  weekLetters: number;
  monthHasanat: number;
  monthLetters: number;
  totalHasanat: number;
  totalLetters: number;
  totalAyahs: number;
  activeDaysCount: number;
  currentStreak: number;
  longestStreak: number;
  readToday: boolean;
  missedDaysLast30: number;
  nightStreakCurrent: number;
  nightStreakLongest: number;
  nightSunnahCompletedToday: boolean;
  weeklyStreakCurrent: number;
  weeklyStreakLongest: number;
  weeklyJumuahCompletedThisWeek: boolean;
  prayerStreakDaysCurrent: number;
  prayerStreakDaysLongest: number;
  prayerOnTimeConsecutive: number;
  prayersOnTimeToday: number;
  prayersLoggedToday: number;
  prayerStreakBrokenToday: boolean;
  currentWeekKey: string;
  currentWeekLog: WeeklyJumuahLog;
  todayLog: DailyReadingLog;
  last30Days: CalendarDayCell[];
}

export function createEmptyDayLog(date: string): DailyReadingLog {
  return {
    date,
    lettersRecited: 0,
    hasanat: 0,
    ayahsRecited: 0,
    nightSunnahRepeats: {},
    nightSunnahCompletedIds: [],
    nightSunnahGoalMet: false,
    dailyRoutineRepeats: {},
    dailyRoutineCompletedIds: [],
    fardPrayers: {},
    postFardAdhkarCompleted: [],
    bedtimeDuasCompleted: false,
    updatedAt: Date.now(),
  };
}

export function createEmptyWeeklyLog(weekKey: string): WeeklyJumuahLog {
  return {
    weekKey,
    completedIds: [],
    goalMet: false,
    updatedAt: Date.now(),
  };
}

export function getRequiredNightIds(preset: NightSunnahGoalPreset): NightSunnahId[] {
  return preset === 'complete' ? ALL_NIGHT_SUNNAH_IDS : CORE_NIGHT_SUNNAH_IDS;
}

function getDefaultDashboardState(): DashboardState {
  return {
    profile: {
      displayName: 'Reader',
      dailyHasanatGoal: 5000,
      nightGoalPreset: 'core',
      weeklyGoalPreset: 'essential',
      prayerWindowMinutes: 90,
      countRepeatedRecitations: true,
    },
    logsByDate: {},
    weeklyLogsByWeekKey: {},
  };
}

export function loadDashboardState(): DashboardState {
  try {
    const raw = localStorage.getItem(DASHBOARD_STORAGE_KEY);
    if (!raw) return getDefaultDashboardState();
    const parsed = JSON.parse(raw) as Partial<DashboardState>;
    const defaults = getDefaultDashboardState();

    const profile: DashboardProfile = {
      displayName:
        typeof parsed.profile?.displayName === 'string' && parsed.profile.displayName.trim()
          ? parsed.profile.displayName
          : defaults.profile.displayName,
      dailyHasanatGoal:
        typeof parsed.profile?.dailyHasanatGoal === 'number' &&
        parsed.profile.dailyHasanatGoal >= 100
          ? parsed.profile.dailyHasanatGoal
          : defaults.profile.dailyHasanatGoal,
      nightGoalPreset:
        parsed.profile?.nightGoalPreset === 'complete' ? 'complete' : 'core',
      weeklyGoalPreset:
        parsed.profile?.weeklyGoalPreset === 'complete' ? 'complete' : 'essential',
      prayerWindowMinutes: parsed.profile?.prayerWindowMinutes === 60 ? 60 : 90,
      countRepeatedRecitations:
        typeof parsed.profile?.countRepeatedRecitations === 'boolean'
          ? parsed.profile.countRepeatedRecitations
          : true,
    };

    const logsByDate =
      parsed.logsByDate && typeof parsed.logsByDate === 'object'
        ? parsed.logsByDate
        : {};

    const weeklyLogsByWeekKey =
      parsed.weeklyLogsByWeekKey && typeof parsed.weeklyLogsByWeekKey === 'object'
        ? parsed.weeklyLogsByWeekKey
        : {};

    return { profile, logsByDate, weeklyLogsByWeekKey };
  } catch {
    return getDefaultDashboardState();
  }
}

export function saveDashboardState(state: DashboardState): void {
  try {
    localStorage.setItem(DASHBOARD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Handle private-mode or quota issues gracefully
  }
}

export function creditReadingActivity(
  state: DashboardState,
  letters: number,
  ayahsCount = 1,
  dateKey: string = getLocalDateKey()
): DashboardState {
  if (letters <= 0) return state;
  const existing = state.logsByDate[dateKey] ?? createEmptyDayLog(dateKey);
  const nextLetters = existing.lettersRecited + letters;
  const updatedLog: DailyReadingLog = {
    ...existing,
    lettersRecited: nextLetters,
    hasanat: nextLetters * HASANAT_PER_LETTER,
    ayahsRecited: existing.ayahsRecited + ayahsCount,
    updatedAt: Date.now(),
  };

  const nextState: DashboardState = {
    ...state,
    logsByDate: {
      ...state.logsByDate,
      [dateKey]: updatedLog,
    },
  };
  saveDashboardState(nextState);
  return nextState;
}

/**
 * Records completion (or increment for 3x Quls) of a Night Sunnah item for today.
 * Optionally credits estimated Hasanat when checked off manually outside the audio reader.
 */
export function toggleNightSunnahItem(
  state: DashboardState,
  itemId: NightSunnahId,
  options: {
    forceComplete?: boolean;
    creditEstimatedHasanat?: boolean;
    incrementRepeat?: boolean;
  } = {},
  dateKey: string = getLocalDateKey()
): DashboardState {
  const item = getNightSunnahItem(itemId);
  const existing = state.logsByDate[dateKey] ?? createEmptyDayLog(dateKey);
  const currentRepeats = existing.nightSunnahRepeats[itemId] ?? 0;
  const alreadyCompleted = existing.nightSunnahCompletedIds.includes(itemId);

  let nextRepeats = currentRepeats;
  let nextCompletedIds = [...existing.nightSunnahCompletedIds];
  let addedLetters = 0;
  let addedAyahs = 0;

  if (options.incrementRepeat) {
    nextRepeats = Math.min(item.recommendedRepeats, currentRepeats + 1);
    if (nextRepeats >= item.recommendedRepeats && !alreadyCompleted) {
      nextCompletedIds.push(itemId);
    }
  } else if (options.forceComplete) {
    nextRepeats = item.recommendedRepeats;
    if (!alreadyCompleted) {
      nextCompletedIds.push(itemId);
    }
  } else if (alreadyCompleted) {
    // Uncheck item
    nextRepeats = 0;
    nextCompletedIds = nextCompletedIds.filter((id) => id !== itemId);
  } else {
    // Manually check off item (credit estimated letters if requested)
    nextRepeats = item.recommendedRepeats;
    nextCompletedIds.push(itemId);
    if (options.creditEstimatedHasanat) {
      const remainingReps = Math.max(1, item.recommendedRepeats - currentRepeats);
      addedLetters = item.estimatedLetters * remainingReps;
      addedAyahs = (item.endAyah - item.startAyah + 1) * remainingReps;
    }
  }

  const requiredIds = getRequiredNightIds(state.profile.nightGoalPreset);
  const nightSunnahGoalMet = requiredIds.every((id) => nextCompletedIds.includes(id));

  const nextLetters = existing.lettersRecited + addedLetters;
  const updatedLog: DailyReadingLog = {
    ...existing,
    lettersRecited: nextLetters,
    hasanat: nextLetters * HASANAT_PER_LETTER,
    ayahsRecited: existing.ayahsRecited + addedAyahs,
    nightSunnahRepeats: {
      ...existing.nightSunnahRepeats,
      [itemId]: nextRepeats,
    },
    nightSunnahCompletedIds: nextCompletedIds,
    nightSunnahGoalMet,
    updatedAt: Date.now(),
  };

  const nextState: DashboardState = {
    ...state,
    logsByDate: {
      ...state.logsByDate,
      [dateKey]: updatedLog,
    },
  };
  saveDashboardState(nextState);
  return nextState;
}

/**
 * Records progress (or toggles completion) for any Daily Sunnah routine
 * (Post-Fard Ayat al-Kursi / Three Quls, Morning/Evening Quls, Al-Imran,
 * Kafirun & Ikhlas, or Surah Al-Ikhlas x10).
 */
export function recordDailyRoutineProgress(
  state: DashboardState,
  routineId: string,
  options: {
    incrementRepeat?: boolean;
    creditEstimatedHasanat?: boolean;
  } = {},
  dateKey: string = getLocalDateKey()
): DashboardState {
  const spec = resolveDailyRoutineById(routineId);
  if (!spec) return state;

  const existing = state.logsByDate[dateKey] ?? createEmptyDayLog(dateKey);
  const existingRepeats = existing.dailyRoutineRepeats ?? {};
  const existingCompleted = existing.dailyRoutineCompletedIds ?? [];
  const currentRepeats = existingRepeats[routineId] ?? 0;
  const alreadyCompleted = existingCompleted.includes(routineId);

  let nextRepeats = currentRepeats;
  let nextCompleted = [...existingCompleted];
  let addedLetters = 0;
  let addedAyahs = 0;
  const totalAyahsPerPass = spec.segments.reduce(
    (sum, s) => sum + (s.endAyah - s.startAyah + 1),
    0
  );

  if (options.incrementRepeat) {
    nextRepeats = Math.min(spec.recommendedRepeats, currentRepeats + 1);
    if (nextRepeats >= spec.recommendedRepeats && !alreadyCompleted) {
      nextCompleted.push(routineId);
    }
    if (options.creditEstimatedHasanat && nextRepeats > currentRepeats) {
      addedLetters = spec.estimatedLetters;
      addedAyahs = totalAyahsPerPass;
    }
  } else if (alreadyCompleted) {
    nextRepeats = 0;
    nextCompleted = nextCompleted.filter((id) => id !== routineId);
  } else {
    nextRepeats = spec.recommendedRepeats;
    nextCompleted.push(routineId);
    if (options.creditEstimatedHasanat) {
      const remainingReps = Math.max(1, spec.recommendedRepeats - currentRepeats);
      addedLetters = spec.estimatedLetters * remainingReps;
      addedAyahs = totalAyahsPerPass * remainingReps;
    }
  }

  const nextLetters = existing.lettersRecited + addedLetters;
  const updatedLog: DailyReadingLog = {
    ...existing,
    lettersRecited: nextLetters,
    hasanat: nextLetters * HASANAT_PER_LETTER,
    ayahsRecited: existing.ayahsRecited + addedAyahs,
    dailyRoutineRepeats: {
      ...existingRepeats,
      [routineId]: nextRepeats,
    },
    dailyRoutineCompletedIds: nextCompleted,
    updatedAt: Date.now(),
  };

  const nextState: DashboardState = {
    ...state,
    logsByDate: {
      ...state.logsByDate,
      [dateKey]: updatedLog,
    },
  };
  saveDashboardState(nextState);
  return nextState;
}

/**
 * Records or toggles completion of a Weekly Jumu'ah chapter (Surah Al-Kahf + optional Friday Surahs).
 */
export function toggleWeeklyJumuahItem(
  state: DashboardState,
  itemId: WeeklyJumuahId,
  weekKey: string,
  options: {
    forceComplete?: boolean;
    creditEstimatedHasanat?: boolean;
  } = {},
  dateKey: string = getLocalDateKey()
): DashboardState {
  const item = getWeeklyJumuahItem(itemId);
  const existingWeek = state.weeklyLogsByWeekKey[weekKey] ?? createEmptyWeeklyLog(weekKey);
  const alreadyDone = existingWeek.completedIds.includes(itemId);

  let nextCompletedIds = [...existingWeek.completedIds];
  let addedLetters = 0;
  let addedAyahs = 0;

  if (options.forceComplete) {
    if (!alreadyDone) nextCompletedIds.push(itemId);
  } else if (alreadyDone) {
    nextCompletedIds = nextCompletedIds.filter((id) => id !== itemId);
  } else {
    nextCompletedIds.push(itemId);
    if (options.creditEstimatedHasanat) {
      addedLetters = item.estimatedLetters;
      addedAyahs = item.segments.reduce((s, seg) => s + (seg.endAyah - seg.startAyah + 1), 0);
    }
  }

  const requiredWeekly = getRequiredWeeklyIds(state.profile.weeklyGoalPreset);
  const goalMet = requiredWeekly.every((id) => nextCompletedIds.includes(id));

  const updatedWeek: WeeklyJumuahLog = {
    ...existingWeek,
    completedIds: nextCompletedIds,
    goalMet,
    updatedAt: Date.now(),
  };

  let nextLogsByDate = state.logsByDate;
  if (addedLetters > 0) {
    const existingDay = state.logsByDate[dateKey] ?? createEmptyDayLog(dateKey);
    const nextLetters = existingDay.lettersRecited + addedLetters;
    nextLogsByDate = {
      ...state.logsByDate,
      [dateKey]: {
        ...existingDay,
        lettersRecited: nextLetters,
        hasanat: nextLetters * HASANAT_PER_LETTER,
        ayahsRecited: existingDay.ayahsRecited + addedAyahs,
        updatedAt: Date.now(),
      },
    };
  }

  const nextState: DashboardState = {
    ...state,
    logsByDate: nextLogsByDate,
    weeklyLogsByWeekKey: {
      ...state.weeklyLogsByWeekKey,
      [weekKey]: updatedWeek,
    },
  };
  saveDashboardState(nextState);
  return nextState;
}

/**
 * Logs (or unlogs) one of the 5 daily obligatory (Fard) prayers.
 * Marks it 'on-time' if logged within `windowMinutes` (60 or 90 min) of local prayer start,
 * otherwise records it honestly as 'late'.
 */
export function toggleFardPrayerLog(
  state: DashboardState,
  prayerId: FardPrayerId,
  prayerStartTime: Date,
  now: Date = new Date(),
  dateKey: string = getLocalDateKey(now)
): DashboardState {
  const existing = state.logsByDate[dateKey] ?? createEmptyDayLog(dateKey);
  const existingPrayers = { ...(existing.fardPrayers ?? {}) };

  if (existingPrayers[prayerId]) {
    delete existingPrayers[prayerId];
  } else {
    const elapsedMs = now.getTime() - prayerStartTime.getTime();
    const elapsedMinutes = Math.max(0, Math.round(elapsedMs / 60000));
    const windowMs = state.profile.prayerWindowMinutes * 60 * 1000;
    const isOnTime = elapsedMs <= windowMs;

    existingPrayers[prayerId] = {
      status: isOnTime ? 'on-time' : 'late',
      loggedAt: now.getTime(),
      minutesAfterStart: elapsedMinutes,
    };
  }

  const updatedLog: DailyReadingLog = {
    ...existing,
    fardPrayers: existingPrayers,
    updatedAt: Date.now(),
  };

  const nextState: DashboardState = {
    ...state,
    logsByDate: {
      ...state.logsByDate,
      [dateKey]: updatedLog,
    },
  };
  saveDashboardState(nextState);
  return nextState;
}

/**
 * Marks the complete Post-Fard Adhkar session done for a specific prayer today.
 */
export function markPostFardAdhkarCompleted(
  state: DashboardState,
  prayerId: FardPrayerId,
  dateKey: string = getLocalDateKey()
): DashboardState {
  const existing = state.logsByDate[dateKey] ?? createEmptyDayLog(dateKey);
  const prevList = existing.postFardAdhkarCompleted ?? [];
  if (prevList.includes(prayerId)) return state;

  const updatedLog: DailyReadingLog = {
    ...existing,
    postFardAdhkarCompleted: [...prevList, prayerId],
    updatedAt: Date.now(),
  };
  const nextState: DashboardState = {
    ...state,
    logsByDate: {
      ...state.logsByDate,
      [dateKey]: updatedLog,
    },
  };
  saveDashboardState(nextState);
  return nextState;
}

/**
 * Marks tonight's Before-Sleep Bedtime Duas completed.
 */
export function markBedtimeDuasCompleted(
  state: DashboardState,
  completed = true,
  dateKey: string = getLocalDateKey()
): DashboardState {
  const existing = state.logsByDate[dateKey] ?? createEmptyDayLog(dateKey);
  const updatedLog: DailyReadingLog = {
    ...existing,
    bedtimeDuasCompleted: completed,
    updatedAt: Date.now(),
  };
  const nextState: DashboardState = {
    ...state,
    logsByDate: {
      ...state.logsByDate,
      [dateKey]: updatedLog,
    },
  };
  saveDashboardState(nextState);
  return nextState;
}

export function updateDashboardProfile(
  state: DashboardState,
  patch: Partial<DashboardProfile>
): DashboardState {
  const nextProfile: DashboardProfile = {
    ...state.profile,
    ...patch,
  };

  // Re-evaluate today's nightSunnahGoalMet if nightGoalPreset changed
  const todayKey = getLocalDateKey();
  const nextLogs = { ...state.logsByDate };
  if (patch.nightGoalPreset && nextLogs[todayKey]) {
    const req = getRequiredNightIds(nextProfile.nightGoalPreset);
    nextLogs[todayKey] = {
      ...nextLogs[todayKey],
      nightSunnahGoalMet: req.every((id) =>
        nextLogs[todayKey].nightSunnahCompletedIds.includes(id)
      ),
    };
  }

  // Re-evaluate weekly goalMet if weeklyGoalPreset changed
  const nextWeeklyLogs = { ...state.weeklyLogsByWeekKey };
  if (patch.weeklyGoalPreset) {
    const reqW = getRequiredWeeklyIds(nextProfile.weeklyGoalPreset);
    for (const [wk, wlog] of Object.entries(nextWeeklyLogs)) {
      if (!wlog) continue;
      nextWeeklyLogs[wk] = {
        ...wlog,
        goalMet: reqW.every((id) => wlog.completedIds.includes(id)),
      };
    }
  }

  const nextState: DashboardState = {
    profile: nextProfile,
    logsByDate: nextLogs,
    weeklyLogsByWeekKey: nextWeeklyLogs,
  };
  saveDashboardState(nextState);
  return nextState;
}

function computeStreaks(
  activeDateSet: Set<string>,
  todayKey: string
): { current: number; longest: number } {
  if (activeDateSet.size === 0) return { current: 0, longest: 0 };

  // Current streak: counts backwards from today (or yesterday if today isn't done yet)
  let current = 0;
  let cursor = activeDateSet.has(todayKey)
    ? todayKey
    : addDaysToDateKey(todayKey, -1);

  while (activeDateSet.has(cursor)) {
    current += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  // Longest streak across all recorded dates
  const sortedDates = Array.from(activeDateSet).sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;

  for (const d of sortedDates) {
    if (prev !== null && addDaysToDateKey(prev, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = d;
  }

  return { current, longest };
}

function computeWeeklyStreaks(
  completedWeekSet: Set<string>,
  currentWeekKey: string
): { current: number; longest: number } {
  if (completedWeekSet.size === 0) return { current: 0, longest: 0 };

  let current = 0;
  let cursor = completedWeekSet.has(currentWeekKey)
    ? currentWeekKey
    : addDaysToDateKey(currentWeekKey, -7);

  while (completedWeekSet.has(cursor)) {
    current += 1;
    cursor = addDaysToDateKey(cursor, -7);
  }

  const sortedWeeks = Array.from(completedWeekSet).sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const w of sortedWeeks) {
    if (prev !== null && addDaysToDateKey(prev, 7) === w) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = w;
  }

  return { current, longest };
}

export function computeDashboardMetrics(
  state: DashboardState,
  now: Date = new Date(),
  activeWeekKey?: string,
  prayerSchedule?: PrayerScheduleSnapshot
): DashboardMetrics {
  const todayKey = getLocalDateKey(now);
  const currentMonthPrefix = todayKey.slice(0, 7); // YYYY-MM
  const weekStartKey = addDaysToDateKey(todayKey, -6);

  const todayLog = state.logsByDate[todayKey] ?? createEmptyDayLog(todayKey);
  const fallbackDaysSinceFri = (now.getDay() - 5 + 7) % 7;
  const currentWeekKey = activeWeekKey ?? addDaysToDateKey(todayKey, -fallbackDaysSinceFri);
  const currentWeekLog =
    state.weeklyLogsByWeekKey?.[currentWeekKey] ?? createEmptyWeeklyLog(currentWeekKey);

  let weekHasanat = 0;
  let weekLetters = 0;
  let monthHasanat = 0;
  let monthLetters = 0;
  let totalHasanat = 0;
  let totalLetters = 0;
  let totalAyahs = 0;

  const activeReadingDates = new Set<string>();
  const nightSunnahDates = new Set<string>();
  const fullOnTimePrayerDates = new Set<string>();
  let earliestActiveDate: string | null = null;

  for (const [dateKey, log] of Object.entries(state.logsByDate)) {
    if (!log) continue;
    const isActiveDay =
      log.hasanat > 0 ||
      log.nightSunnahCompletedIds.length > 0 ||
      (log.dailyRoutineCompletedIds?.length ?? 0) > 0;
    if (isActiveDay) {
      activeReadingDates.add(dateKey);
      if (!earliestActiveDate || dateKey < earliestActiveDate) {
        earliestActiveDate = dateKey;
      }
    }
    if (log.nightSunnahGoalMet) {
      nightSunnahDates.add(dateKey);
    }

    const allFiveOnTime = ALL_FARD_PRAYER_IDS.every(
      (pid) => log.fardPrayers?.[pid]?.status === 'on-time'
    );
    if (allFiveOnTime) {
      fullOnTimePrayerDates.add(dateKey);
    }

    totalHasanat += log.hasanat;
    totalLetters += log.lettersRecited;
    totalAyahs += log.ayahsRecited;

    if (dateKey >= weekStartKey && dateKey <= todayKey) {
      weekHasanat += log.hasanat;
      weekLetters += log.lettersRecited;
    }
    if (dateKey.startsWith(currentMonthPrefix)) {
      monthHasanat += log.hasanat;
      monthLetters += log.lettersRecited;
    }
  }

  const completedWeekSet = new Set<string>();
  for (const [wk, wlog] of Object.entries(state.weeklyLogsByWeekKey ?? {})) {
    if (wlog?.goalMet) completedWeekSet.add(wk);
  }

  const readingStreaks = computeStreaks(activeReadingDates, todayKey);
  const nightStreaks = computeStreaks(nightSunnahDates, todayKey);
  const weeklyStreaks = computeWeeklyStreaks(completedWeekSet, currentWeekKey);

  // Strict 5-Daily-Prayer On-Time Streak:
  // If any arrived prayer today exceeded the 1h / 1.5h window without an on-time log,
  // the current on-time streak resets immediately to 0.
  const windowMs = state.profile.prayerWindowMinutes * 60 * 1000;
  const todayPrayers = todayLog.fardPrayers ?? {};
  const prayersOnTimeToday = ALL_FARD_PRAYER_IDS.filter(
    (pid) => todayPrayers[pid]?.status === 'on-time'
  ).length;
  const prayersLoggedToday = ALL_FARD_PRAYER_IDS.filter((pid) =>
    Boolean(todayPrayers[pid])
  ).length;

  let prayerStreakBrokenToday = false;
  let prayerOnTimeConsecutive = 0;

  if (prayerSchedule) {
    const startTimes: Record<FardPrayerId, Date> = {
      fajr: prayerSchedule.fajr,
      dhuhr: prayerSchedule.dhuhr,
      asr: prayerSchedule.asr,
      maghrib: prayerSchedule.maghrib,
      isha: prayerSchedule.isha,
    };
    const nowMs = now.getTime();

    for (const pid of ALL_FARD_PRAYER_IDS) {
      const entry = todayPrayers[pid];
      const deadlineMs = startTimes[pid].getTime() + windowMs;
      if (entry?.status === 'late') {
        prayerStreakBrokenToday = true;
      } else if (!entry && nowMs > deadlineMs) {
        prayerStreakBrokenToday = true;
      }
    }

    // Count consecutive individual on-time prayers going backwards from the latest arrived prayer today
    const arrivedToday = ALL_FARD_PRAYER_IDS.filter(
      (pid) => nowMs >= startTimes[pid].getTime()
    );
    let hitBreak = false;
    for (let i = arrivedToday.length - 1; i >= 0; i--) {
      const pid = arrivedToday[i];
      const entry = todayPrayers[pid];
      const deadlineMs = startTimes[pid].getTime() + windowMs;
      if (entry?.status === 'on-time') {
        prayerOnTimeConsecutive += 1;
      } else if (!entry && nowMs <= deadlineMs) {
        // Currently inside open grace window for this prayer — skip without breaking
        continue;
      } else {
        hitBreak = true;
        break;
      }
    }

    // Walk backwards through prior calendar days for consecutive on-time prayers
    if (!hitBreak) {
      let cursor = addDaysToDateKey(todayKey, -1);
      for (let d = 0; d < 365; d++) {
        const dayLog = state.logsByDate[cursor];
        if (!dayLog?.fardPrayers) break;
        let brokeDay = false;
        for (let i = ALL_FARD_PRAYER_IDS.length - 1; i >= 0; i--) {
          const pid = ALL_FARD_PRAYER_IDS[i];
          if (dayLog.fardPrayers[pid]?.status === 'on-time') {
            prayerOnTimeConsecutive += 1;
          } else {
            brokeDay = true;
            break;
          }
        }
        if (brokeDay) break;
        cursor = addDaysToDateKey(cursor, -1);
      }
    }
  }

  const rawPrayerDayStreaks = computeStreaks(fullOnTimePrayerDates, todayKey);
  const prayerStreakDaysCurrent = prayerStreakBrokenToday
    ? 0
    : rawPrayerDayStreaks.current;
  const prayerStreakDaysLongest = rawPrayerDayStreaks.longest;

  // Build 30-day visual calendar showing read days vs missed days clearly
  const last30Days: CalendarDayCell[] = [];
  let missedDaysLast30 = 0;

  for (let offset = -29; offset <= 0; offset++) {
    const key = addDaysToDateKey(todayKey, offset);
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const log = state.logsByDate[key];
    const hasActivity = Boolean(
      log &&
        (log.hasanat > 0 ||
          log.nightSunnahCompletedIds.length > 0 ||
          (log.dailyRoutineCompletedIds?.length ?? 0) > 0)
    );

    let status: CalendarDayCell['status'];
    if (hasActivity) {
      status = 'completed';
    } else if (key === todayKey) {
      status = 'today-pending';
    } else if (earliestActiveDate && key > earliestActiveDate) {
      status = 'missed';
      missedDaysLast30 += 1;
    } else {
      status = 'before-start';
    }

    last30Days.push({
      date: key,
      dayOfMonth: d,
      weekdayShort: dt.toLocaleDateString(undefined, { weekday: 'short' }),
      hasanat: log?.hasanat ?? 0,
      letters: log?.lettersRecited ?? 0,
      ayahs: log?.ayahsRecited ?? 0,
      nightSunnahMet: Boolean(log?.nightSunnahGoalMet),
      status,
    });
  }

  const todayGoalPercent =
    state.profile.dailyHasanatGoal > 0
      ? Math.min(100, Math.round((todayLog.hasanat / state.profile.dailyHasanatGoal) * 100))
      : 0;

  return {
    todayKey,
    todayHasanat: todayLog.hasanat,
    todayLetters: todayLog.lettersRecited,
    todayAyahs: todayLog.ayahsRecited,
    todayGoalPercent,
    weekHasanat,
    weekLetters,
    monthHasanat,
    monthLetters,
    totalHasanat,
    totalLetters,
    totalAyahs,
    activeDaysCount: activeReadingDates.size,
    currentStreak: readingStreaks.current,
    longestStreak: readingStreaks.longest,
    readToday: activeReadingDates.has(todayKey),
    missedDaysLast30,
    nightStreakCurrent: nightStreaks.current,
    nightStreakLongest: nightStreaks.longest,
    nightSunnahCompletedToday: todayLog.nightSunnahGoalMet,
    weeklyStreakCurrent: weeklyStreaks.current,
    weeklyStreakLongest: weeklyStreaks.longest,
    weeklyJumuahCompletedThisWeek: currentWeekLog.goalMet,
    prayerStreakDaysCurrent,
    prayerStreakDaysLongest,
    prayerOnTimeConsecutive,
    prayersOnTimeToday,
    prayersLoggedToday,
    prayerStreakBrokenToday,
    currentWeekKey,
    currentWeekLog,
    todayLog,
    last30Days,
  };
}
