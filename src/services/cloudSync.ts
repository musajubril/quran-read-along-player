import type { NightSunnahId } from '../data/nightSunnah';
import { supabase } from '../lib/supabase';
import {
  type DailyReadingLog,
  type DashboardProfile,
  type DashboardState,
  type NightSunnahGoalPreset,
} from '../storage/dashboardStore';
import type { PlaybackSpeed } from '../types';
import type { QuranReadingProgress, SurahProgressMap } from '../types/quran';
import type { ArabicFontId } from '../data/arabicFonts';

interface CloudProfileRow {
  user_id: string;
  display_name: string;
  daily_hasanat_goal: number;
  night_goal_preset: NightSunnahGoalPreset;
  preferred_reciter: string;
  arabic_font: ArabicFontId;
  arabic_font_size: QuranReadingProgress['arabicFontSize'];
  show_transliteration: boolean;
  show_translation: boolean;
  night_reminder_enabled: boolean;
  night_reminder_time: string;
  timezone: string;
  focus_duration_minutes: number;
  updated_at: string;
}

interface CloudLogRow {
  user_id: string;
  local_date: string;
  letters_recited: number;
  hasanat: number;
  ayahs_recited: number;
  night_sunnah_repeats: Partial<Record<NightSunnahId, number>>;
  night_sunnah_completed_ids: NightSunnahId[];
  night_sunnah_goal_met: boolean;
  updated_at: string;
}

interface CloudBookmarkRow {
  user_id: string;
  reciter_id: string;
  surah_number: number;
  surah_english_name: string;
  surah_arabic_name: string;
  ayah_number_in_surah: number;
  total_ayahs: number;
  playback_rate: number;
  completed_surahs: number[];
  surah_progress_map: SurahProgressMap;
  updated_at: string;
}

export interface MergedCloudSnapshot {
  dashboardState: DashboardState;
  quranProgress: QuranReadingProgress | null;
  surahProgressMap: SurahProgressMap;
  reminderSettings: {
    enabled: boolean;
    time: string;
    timezone: string;
    focusMinutes: number;
  };
  arabicFont: ArabicFontId;
}

/**
 * Merges local guest reading data with cloud Supabase records on sign-in,
 * preserving the highest Hasanat/letters per date so zero progress is ever lost.
 */
export async function syncAndMergeOnSignIn(
  userId: string,
  fallbackDisplayName: string,
  localDashboard: DashboardState,
  localQuranProgress: QuranReadingProgress | null,
  localSurahMap: SurahProgressMap,
  localArabicFont: ArabicFontId
): Promise<MergedCloudSnapshot | null> {
  if (!supabase) return null;

  const [profileRes, logsRes, bookmarkRes] = await Promise.all([
    supabase.from('user_profiles').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('daily_reading_logs').select('*').eq('user_id', userId),
    supabase.from('reading_bookmarks').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  const cloudProfile = profileRes.data as CloudProfileRow | null;
  const cloudLogs = (logsRes.data ?? []) as CloudLogRow[];
  const cloudBookmark = bookmarkRes.data as CloudBookmarkRow | null;

  // 1. Merge profile
  const mergedProfile: DashboardProfile = {
    displayName:
      cloudProfile?.display_name && cloudProfile.display_name !== 'Reader'
        ? cloudProfile.display_name
        : localDashboard.profile.displayName !== 'Reader'
          ? localDashboard.profile.displayName
          : fallbackDisplayName || 'Reader',
    dailyHasanatGoal:
      cloudProfile?.daily_hasanat_goal ?? localDashboard.profile.dailyHasanatGoal,
    nightGoalPreset:
      cloudProfile?.night_goal_preset ?? localDashboard.profile.nightGoalPreset,
    weeklyGoalPreset: localDashboard.profile.weeklyGoalPreset,
    prayerWindowMinutes: localDashboard.profile.prayerWindowMinutes,
    countRepeatedRecitations: localDashboard.profile.countRepeatedRecitations,
  };

  // 2. Merge daily_reading_logs by date (keep max letters/hasanat + union of Night Sunnah completions)
  const mergedLogs: Record<string, DailyReadingLog> = { ...localDashboard.logsByDate };
  const logsToUpsert: CloudLogRow[] = [];

  for (const row of cloudLogs) {
    const local = mergedLogs[row.local_date];
    if (!local) {
      mergedLogs[row.local_date] = {
        date: row.local_date,
        lettersRecited: row.letters_recited,
        hasanat: row.hasanat,
        ayahsRecited: row.ayahs_recited,
        nightSunnahRepeats: row.night_sunnah_repeats ?? {},
        nightSunnahCompletedIds: row.night_sunnah_completed_ids ?? [],
        nightSunnahGoalMet: row.night_sunnah_goal_met,
        updatedAt: Date.parse(row.updated_at) || Date.now(),
      };
    } else {
      const mergedCompleted = Array.from(
        new Set([...local.nightSunnahCompletedIds, ...(row.night_sunnah_completed_ids ?? [])])
      );
      const mergedRepeats: Partial<Record<NightSunnahId, number>> = {
        ...(row.night_sunnah_repeats ?? {}),
      };
      for (const [k, v] of Object.entries(local.nightSunnahRepeats)) {
        const key = k as NightSunnahId;
        mergedRepeats[key] = Math.max(mergedRepeats[key] ?? 0, v ?? 0);
      }

      const maxLetters = Math.max(local.lettersRecited, row.letters_recited);
      mergedLogs[row.local_date] = {
        date: row.local_date,
        lettersRecited: maxLetters,
        hasanat: maxLetters * 10,
        ayahsRecited: Math.max(local.ayahsRecited, row.ayahs_recited),
        nightSunnahRepeats: mergedRepeats,
        nightSunnahCompletedIds: mergedCompleted,
        nightSunnahGoalMet: local.nightSunnahGoalMet || row.night_sunnah_goal_met,
        dailyRoutineRepeats: local.dailyRoutineRepeats ?? {},
        dailyRoutineCompletedIds: local.dailyRoutineCompletedIds ?? [],
        updatedAt: Math.max(local.updatedAt, Date.parse(row.updated_at) || 0),
      };
    }
  }

  for (const log of Object.values(mergedLogs)) {
    logsToUpsert.push({
      user_id: userId,
      local_date: log.date,
      letters_recited: log.lettersRecited,
      hasanat: log.hasanat,
      ayahs_recited: log.ayahsRecited,
      night_sunnah_repeats: log.nightSunnahRepeats,
      night_sunnah_completed_ids: log.nightSunnahCompletedIds,
      night_sunnah_goal_met: log.nightSunnahGoalMet,
      updated_at: new Date(log.updatedAt || Date.now()).toISOString(),
    });
  }

  // 3. Merge Quran reading bookmark (most recently updated wins + union of completedSurahs)
  const mergedArabicFont: ArabicFontId = cloudProfile?.arabic_font ?? localArabicFont;
  let mergedQuranProgress: QuranReadingProgress | null = localQuranProgress;
  const mergedSurahMap: SurahProgressMap = {
    ...(cloudBookmark?.surah_progress_map ?? {}),
    ...localSurahMap,
  };

  if (cloudBookmark) {
    const cloudUpdatedAt = Date.parse(cloudBookmark.updated_at) || 0;
    const localUpdatedAt = localQuranProgress?.updatedAt ?? 0;
    const unionCompleted = Array.from(
      new Set([
        ...(localQuranProgress?.completedSurahs ?? []),
        ...(cloudBookmark.completed_surahs ?? []),
      ])
    );

    if (!localQuranProgress || cloudUpdatedAt > localUpdatedAt) {
      mergedQuranProgress = {
        reciterId: cloudBookmark.reciter_id,
        surahNumber: cloudBookmark.surah_number,
        surahEnglishName: cloudBookmark.surah_english_name,
        surahArabicName: cloudBookmark.surah_arabic_name,
        ayahNumberInSurah: cloudBookmark.ayah_number_in_surah,
        totalAyahs: cloudBookmark.total_ayahs,
        playbackRate: (Number(cloudBookmark.playback_rate) as PlaybackSpeed) || 1,
        showTransliteration:
          cloudProfile?.show_transliteration ?? localQuranProgress?.showTransliteration ?? true,
        showTranslation:
          cloudProfile?.show_translation ?? localQuranProgress?.showTranslation ?? true,
        arabicFontSize:
          cloudProfile?.arabic_font_size ?? localQuranProgress?.arabicFontSize ?? 'md',
        arabicFont: mergedArabicFont,
        completedSurahs: unionCompleted,
        updatedAt: Math.max(cloudUpdatedAt, localUpdatedAt),
      };
    } else {
      mergedQuranProgress = {
        ...localQuranProgress,
        completedSurahs: unionCompleted,
      };
    }
  }

  // Upsert merged profile, logs, and bookmark back to Supabase
  const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  await supabase.from('user_profiles').upsert({
    user_id: userId,
    display_name: mergedProfile.displayName,
    daily_hasanat_goal: mergedProfile.dailyHasanatGoal,
    night_goal_preset: mergedProfile.nightGoalPreset,
    preferred_reciter: mergedQuranProgress?.reciterId ?? cloudProfile?.preferred_reciter ?? 'ar.alafasy',
    arabic_font: mergedArabicFont,
    arabic_font_size: mergedQuranProgress?.arabicFontSize ?? cloudProfile?.arabic_font_size ?? 'md',
    show_transliteration: mergedQuranProgress?.showTransliteration ?? true,
    show_translation: mergedQuranProgress?.showTranslation ?? true,
    night_reminder_enabled: cloudProfile?.night_reminder_enabled ?? false,
    night_reminder_time: cloudProfile?.night_reminder_time ?? '22:00',
    timezone: cloudProfile?.timezone ?? userTz,
    focus_duration_minutes: cloudProfile?.focus_duration_minutes ?? 15,
    updated_at: new Date().toISOString(),
  });

  if (logsToUpsert.length > 0) {
    await supabase.from('daily_reading_logs').upsert(logsToUpsert);
  }

  if (mergedQuranProgress) {
    await supabase.from('reading_bookmarks').upsert({
      user_id: userId,
      reciter_id: mergedQuranProgress.reciterId,
      surah_number: mergedQuranProgress.surahNumber,
      surah_english_name: mergedQuranProgress.surahEnglishName,
      surah_arabic_name: mergedQuranProgress.surahArabicName,
      ayah_number_in_surah: mergedQuranProgress.ayahNumberInSurah,
      total_ayahs: mergedQuranProgress.totalAyahs,
      playback_rate: mergedQuranProgress.playbackRate,
      completed_surahs: mergedQuranProgress.completedSurahs,
      surah_progress_map: mergedSurahMap,
      updated_at: new Date(mergedQuranProgress.updatedAt || Date.now()).toISOString(),
    });
  }

  return {
    dashboardState: {
      profile: mergedProfile,
      logsByDate: mergedLogs,
      weeklyLogsByWeekKey: localDashboard.weeklyLogsByWeekKey ?? {},
    },
    quranProgress: mergedQuranProgress,
    surahProgressMap: mergedSurahMap,
    reminderSettings: {
      enabled: cloudProfile?.night_reminder_enabled ?? false,
      time: cloudProfile?.night_reminder_time ?? '22:00',
      timezone: cloudProfile?.timezone ?? userTz,
      focusMinutes: cloudProfile?.focus_duration_minutes ?? 15,
    },
    arabicFont: mergedArabicFont,
  };
}

export async function pushDayLogToCloud(
  userId: string,
  log: DailyReadingLog
): Promise<void> {
  if (!supabase) return;
  await supabase.from('daily_reading_logs').upsert({
    user_id: userId,
    local_date: log.date,
    letters_recited: log.lettersRecited,
    hasanat: log.hasanat,
    ayahs_recited: log.ayahsRecited,
    night_sunnah_repeats: log.nightSunnahRepeats,
    night_sunnah_completed_ids: log.nightSunnahCompletedIds,
    night_sunnah_goal_met: log.nightSunnahGoalMet,
    updated_at: new Date().toISOString(),
  });
}

export async function pushProfileToCloud(
  userId: string,
  patch: Partial<{
    display_name: string;
    daily_hasanat_goal: number;
    night_goal_preset: NightSunnahGoalPreset;
    preferred_reciter: string;
    arabic_font: ArabicFontId;
    arabic_font_size: QuranReadingProgress['arabicFontSize'];
    show_transliteration: boolean;
    show_translation: boolean;
    night_reminder_enabled: boolean;
    night_reminder_time: string;
    timezone: string;
    focus_duration_minutes: number;
  }>
): Promise<void> {
  if (!supabase) return;
  await supabase.from('user_profiles').upsert({
    user_id: userId,
    ...patch,
    updated_at: new Date().toISOString(),
  });
}

export async function pushBookmarkToCloud(
  userId: string,
  bookmark: QuranReadingProgress,
  surahMap: SurahProgressMap
): Promise<void> {
  if (!supabase) return;
  await supabase.from('reading_bookmarks').upsert({
    user_id: userId,
    reciter_id: bookmark.reciterId,
    surah_number: bookmark.surahNumber,
    surah_english_name: bookmark.surahEnglishName,
    surah_arabic_name: bookmark.surahArabicName,
    ayah_number_in_surah: bookmark.ayahNumberInSurah,
    total_ayahs: bookmark.totalAyahs,
    playback_rate: bookmark.playbackRate,
    completed_surahs: bookmark.completedSurahs,
    surah_progress_map: surahMap,
    updated_at: new Date().toISOString(),
  });
}
