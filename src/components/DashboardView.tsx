import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clapperboard,
  Cloud,
  Flame,
  LogIn,
  Moon,
  Pencil,
  Play,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  NIGHT_SUNNAH_ITEMS,
  type NightSunnahId,
} from '../data/nightSunnah';
import {
  getRequiredWeeklyIds,
  WEEKLY_JUMUAH_ITEMS,
  type SunnahRoutineSpec,
  type WeeklyGoalPreset,
  type WeeklyJumuahId,
} from '../data/sunnahRoutines';
import {
  getRequiredNightIds,
  type DashboardMetrics,
  type DashboardProfile,
  type NightSunnahGoalPreset,
  type PrayerOnTimeWindowMinutes,
} from '../storage/dashboardStore';
import type {
  FardPrayerId,
  PrayerMethodId,
  PrayerScheduleSnapshot,
} from '../services/prayerTimes';
import type { QuranReadingProgress } from '../types/quran';
import type { NightReminderPrefs } from '../services/pushNotifications';
import {
  formatHasanat,
  formatHasanatCompact,
  getTimeGreeting,
  getTodayHijriDate,
  HASANAT_PER_LETTER,
} from '../utils/hasanat';
import { BedtimeReminderCard } from './BedtimeReminderCard';
import { DailySunnahSection } from './DailySunnahSection';
import { FiveDailyPrayersCard } from './FiveDailyPrayersCard';
import { PrayerTimesBar } from './PrayerTimesBar';
import { QuranContinueHero } from './QuranContinueHero';

interface DashboardViewProps {
  profile: DashboardProfile;
  metrics: DashboardMetrics;
  prayerSchedule: PrayerScheduleSnapshot;
  isLocatingPrayer: boolean;
  prayerLocationError: string | null;
  quranProgress: QuranReadingProgress | null;
  userId: string | null;
  userEmail: string | null;
  reminderPrefs: NightReminderPrefs;
  onContinueQuran: () => void;
  onBrowseQuran: () => void;
  onOpenReelStudio: () => void;
  onOpenAuth: () => void;
  onStartNightSunnah: (startItemId?: NightSunnahId) => void;
  onToggleNightItem: (itemId: NightSunnahId) => void;
  onStartWeeklyJumuah: (startItemId?: WeeklyJumuahId) => void;
  onToggleWeeklyItem: (itemId: WeeklyJumuahId) => void;
  onToggleDailyRoutine: (routineId: string) => void;
  onIncrementDailyRoutine: (routineId: string) => void;
  onOpenDailyReader: (routine: SunnahRoutineSpec) => void;
  onToggleFardPrayer: (prayerId: FardPrayerId, startTime: Date) => void;
  onChangePrayerWindowMinutes: (minutes: PrayerOnTimeWindowMinutes) => void;
  onOpenPostFardAdhkar: (prayerId: FardPrayerId) => void;
  onOpenBedtimeDuas: () => void;
  onRequestGpsLocation: () => void;
  onResetPrayerLocation: () => void;
  onChangePrayerMethod: (method: PrayerMethodId) => void;
  onUpdateProfile: (patch: Partial<DashboardProfile>) => void;
  onUpdateReminderPrefs: (patch: Partial<NightReminderPrefs>) => void;
  onStartFocusSession: (
    minutes: number,
    target: 'continue' | 'night-sunnah' | 'bedtime-duas'
  ) => void;
}

const DAILY_GOAL_OPTIONS = [
  { value: '1500', label: '1,500 Hasanat (~150 letters · Al-Fatihah)' },
  { value: '5000', label: '5,000 Hasanat (~500 letters · ~1 page)' },
  { value: '10000', label: '10,000 Hasanat (~1,000 letters · ~2 pages)' },
  { value: '25000', label: '25,000 Hasanat (~2,500 letters · ~5 pages)' },
  { value: '50000', label: '50,000 Hasanat (~5,000 letters · ~½ Juz)' },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  metrics,
  prayerSchedule,
  isLocatingPrayer,
  prayerLocationError,
  quranProgress,
  userId,
  userEmail,
  reminderPrefs,
  onContinueQuran,
  onBrowseQuran,
  onOpenReelStudio,
  onOpenAuth,
  onStartNightSunnah,
  onToggleNightItem,
  onStartWeeklyJumuah,
  onToggleWeeklyItem,
  onToggleDailyRoutine,
  onIncrementDailyRoutine,
  onOpenDailyReader,
  onToggleFardPrayer,
  onChangePrayerWindowMinutes,
  onOpenPostFardAdhkar,
  onOpenBedtimeDuas,
  onRequestGpsLocation,
  onResetPrayerLocation,
  onChangePrayerMethod,
  onUpdateProfile,
  onUpdateReminderPrefs,
  onStartFocusSession,
}) => {
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(profile.displayName);
  const [draftGoal, setDraftGoal] = useState(String(profile.dailyHasanatGoal));

  const greeting = getTimeGreeting();
  const hijriDate = getTodayHijriDate();
  const requiredNightIds = getRequiredNightIds(profile.nightGoalPreset);
  const completedRequiredNightCount = requiredNightIds.filter((id) =>
    metrics.todayLog.nightSunnahCompletedIds.includes(id)
  ).length;
  const requiredWeeklyIds = getRequiredWeeklyIds(profile.weeklyGoalPreset);
  const completedRequiredWeeklyCount = requiredWeeklyIds.filter((id) =>
    metrics.currentWeekLog.completedIds.includes(id)
  ).length;

  const saveProfileEdits = () => {
    const cleanedName = draftName.trim() || 'Reader';
    const parsedGoal = Math.max(100, Number(draftGoal) || 5000);
    onUpdateProfile({
      displayName: cleanedName,
      dailyHasanatGoal: parsedGoal,
    });
    setEditingProfile(false);
  };

  return (
    <div className="dashboard-stack">
      {/* Greeting & Hijri Date Banner */}
      <section className="dash-greeting-card" aria-label="Personal Greeting">
        <div className="dash-greeting-left">
          <div className="dash-hijri-row">
            <span className="dash-hijri-pill">
              <Calendar size={13} />
              <span>{hijriDate}</span>
            </span>
            {userEmail ? (
              <span className="completed-pill" title={`Synced to ${userEmail}`}>
                <Cloud size={12} /> Cloud Synced
              </span>
            ) : (
              <button
                type="button"
                className="dash-sync-cta"
                onClick={onOpenAuth}
              >
                <LogIn size={12} /> Sign in to sync across devices
              </button>
            )}
            {prayerSchedule.isNightWindow && !metrics.nightSunnahCompletedToday && (
              <span className="dash-night-alert-pill">
                <Moon size={13} />
                <span>Night Sunnah active until Fajr ({prayerSchedule.fajrTimeLabel})</span>
              </span>
            )}
            {prayerSchedule.isJumuahWindow && !metrics.weeklyJumuahCompletedThisWeek && (
              <span className="dash-jumuah-alert-pill">
                <Sparkles size={13} />
                <span>Jumu'ah · Read Surah Al-Kahf</span>
              </span>
            )}
          </div>

          {editingProfile ? (
            <div className="dash-profile-editor">
              <div className="dash-editor-field">
                <label className="dash-editor-label" htmlFor="reader-name-input">
                  Your Name
                </label>
                <Input
                  id="reader-name-input"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Enter your name"
                  className="max-w-[240px]"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveProfileEdits();
                    if (e.key === 'Escape') setEditingProfile(false);
                  }}
                />
              </div>

              <div className="dash-editor-field">
                <span className="dash-editor-label">Daily Hasanat Goal</span>
                <Select value={draftGoal} onValueChange={setDraftGoal}>
                  <SelectTrigger className="w-[290px]" aria-label="Daily Hasanat Goal">
                    <SelectValue placeholder="Choose daily goal" />
                  </SelectTrigger>
                  <SelectContent>
                    {DAILY_GOAL_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="dash-editor-actions">
                <button type="button" className="btn-primary btn-sm" onClick={saveProfileEdits}>
                  <Check size={14} />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => {
                    setDraftName(profile.displayName);
                    setDraftGoal(String(profile.dailyHasanatGoal));
                    setEditingProfile(false);
                  }}
                >
                  <X size={14} />
                  <span>Cancel</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="dash-greeting-title-row">
                <h1 className="dash-greeting-title">
                  {greeting.salutation}, {profile.displayName}
                </h1>
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => {
                    setDraftName(profile.displayName);
                    setDraftGoal(String(profile.dailyHasanatGoal));
                    setEditingProfile(true);
                  }}
                  title="Edit display name and daily Hasanat goal"
                >
                  <Pencil size={13} />
                  <span>Personalize</span>
                </button>
              </div>
              <p className="dash-greeting-sub">{greeting.subline}</p>
            </>
          )}
        </div>

        <div className="dash-greeting-actions">
          {prayerSchedule.isNightWindow && (
            <button
              type="button"
              className="btn-primary"
              onClick={() => onStartNightSunnah()}
            >
              <Moon size={16} />
              <span>Night Sunnah ({completedRequiredNightCount}/{requiredNightIds.length})</span>
            </button>
          )}
          {prayerSchedule.isJumuahWindow && (
            <button
              type="button"
              className="btn-primary"
              onClick={() => onStartWeeklyJumuah()}
            >
              <Sparkles size={16} />
              <span>Jumu'ah Routine ({completedRequiredWeeklyCount}/{requiredWeeklyIds.length})</span>
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={onOpenReelStudio}>
            <Clapperboard size={16} />
            <span>Create Reel Clip</span>
          </button>
          <button type="button" className="btn-secondary" onClick={onBrowseQuran}>
            <BookOpen size={16} />
            <span>Browse Surahs</span>
          </button>
        </div>
      </section>

      {/* Local Prayer Times Bar (Offline Adhan Calculation + GPS / Method Controls) */}
      <PrayerTimesBar
        schedule={prayerSchedule}
        isLocating={isLocatingPrayer}
        locationError={prayerLocationError}
        onRequestGps={onRequestGpsLocation}
        onResetLocation={onResetPrayerLocation}
        onChangeMethod={onChangePrayerMethod}
      />

      {/* 5 Daily Fard Prayers Tracker & Strict On-Time Streak */}
      <FiveDailyPrayersCard
        schedule={prayerSchedule}
        fardPrayers={metrics.todayLog.fardPrayers ?? {}}
        postFardAdhkarCompleted={metrics.todayLog.postFardAdhkarCompleted ?? []}
        windowMinutes={profile.prayerWindowMinutes}
        prayerStreakDaysCurrent={metrics.prayerStreakDaysCurrent}
        prayerStreakDaysLongest={metrics.prayerStreakDaysLongest}
        prayerOnTimeConsecutive={metrics.prayerOnTimeConsecutive}
        prayersOnTimeToday={metrics.prayersOnTimeToday}
        prayerStreakBrokenToday={metrics.prayerStreakBrokenToday}
        onTogglePrayer={onToggleFardPrayer}
        onChangeWindowMinutes={onChangePrayerWindowMinutes}
        onOpenPostFardAdhkar={onOpenPostFardAdhkar}
      />

      {/* Continue Reading Hero (if bookmark exists) */}
      {quranProgress && (
        <QuranContinueHero progress={quranProgress} onContinue={onContinueQuran} />
      )}

      {/* Hasanat Breakdown (Today / Week / Month / All-Time) */}
      <section aria-label="Hasanat Summary">
        <div className="dash-section-header">
          <div>
            <h2 className="section-heading">Hasanat Tracker</h2>
            <p className="section-subheading">
              Calculated at {HASANAT_PER_LETTER} Hasanat per Arabic letter recited (Jami` at-Tirmidhi
              2910)
            </p>
          </div>
          <span className="dash-hadith-badge">
            <Sparkles size={13} />
            <span>1 Arabic Letter = 10 Hasanat</span>
          </span>
        </div>

        <div className="hasanat-grid">
          <article className="stat-card stat-card-featured">
            <div className="stat-card-top">
              <span className="stat-label">Today's Hasanat</span>
              <Target size={16} className="stat-icon-emerald" />
            </div>
            <div className="stat-value">{formatHasanat(metrics.todayHasanat)}</div>
            <div className="stat-sub">
              {formatHasanat(metrics.todayLetters)} letters · {metrics.todayAyahs}{' '}
              {metrics.todayAyahs === 1 ? 'ayah' : 'ayahs'}
            </div>
            <div className="stat-goal-block">
              <div className="progress-track progress-track-xs">
                <div
                  className="progress-fill progress-fill-emerald"
                  style={{ width: `${metrics.todayGoalPercent}%` }}
                />
              </div>
              <span className="stat-goal-label">
                {metrics.todayGoalPercent}% of {formatHasanat(profile.dailyHasanatGoal)} daily goal
              </span>
            </div>
          </article>

          <article className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">This Week (7 Days)</span>
              <Calendar size={16} className="stat-icon-teal" />
            </div>
            <div className="stat-value">{formatHasanat(metrics.weekHasanat)}</div>
            <div className="stat-sub">{formatHasanat(metrics.weekLetters)} Arabic letters</div>
          </article>

          <article className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">This Month</span>
              <Sparkles size={16} className="stat-icon-gold" />
            </div>
            <div className="stat-value">{formatHasanat(metrics.monthHasanat)}</div>
            <div className="stat-sub">{formatHasanat(metrics.monthLetters)} Arabic letters</div>
          </article>

          <article className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">All-Time Total</span>
              <Award size={16} className="stat-icon-teal" />
            </div>
            <div className="stat-value">{formatHasanat(metrics.totalHasanat)}</div>
            <div className="stat-sub">
              {formatHasanat(metrics.totalLetters)} letters across {metrics.activeDaysCount}{' '}
              {metrics.activeDaysCount === 1 ? 'day' : 'days'}
            </div>
          </article>
        </div>

        <p className="hasanat-footnote">
          Minimum estimate based on 10 good deeds per Arabic letter (diacritics and stop signs
          excluded). Allah multiplies further for whom He wills (Al-Baqarah 2:261).
        </p>
      </section>

      {/* Streaks & 30-Day Missed-Days Consistency Grid */}
      <section className="streaks-layout" aria-label="Reading Streaks and Consistency">
        <div className="streak-cards-col">
          {/* Daily Quran Reading Streak */}
          <article className="streak-card">
            <div className="streak-card-header">
              <span className="streak-icon-wrap streak-icon-flame">
                <Flame size={20} />
              </span>
              <div>
                <h3 className="streak-title">Daily Quran Streak</h3>
                <p className="streak-sub">
                  {metrics.readToday
                    ? 'Active today — keep it going!'
                    : metrics.currentStreak > 0
                      ? 'Recite today to protect your streak'
                      : 'Recite any ayah to start your streak'}
                </p>
              </div>
            </div>

            <div className="streak-numbers-row">
              <div>
                <span className="streak-big-num">{metrics.currentStreak}</span>
                <span className="streak-unit">
                  {metrics.currentStreak === 1 ? 'day' : 'days'}
                </span>
              </div>
              <div className="streak-best-pill">Best: {metrics.longestStreak}d</div>
            </div>
          </article>

          {/* 5 Daily Prayers On-Time Streak */}
          <article className="streak-card streak-card-salat">
            <div className="streak-card-header">
              <span className="streak-icon-wrap streak-icon-salat">
                <CheckCircle2 size={20} />
              </span>
              <div>
                <h3 className="streak-title">5 Daily Prayers Streak</h3>
                <p className="streak-sub">
                  {metrics.prayerStreakBrokenToday
                    ? `Window missed today · ${metrics.prayersOnTimeToday}/5 on time`
                    : `${metrics.prayersOnTimeToday}/5 on time today (${
                        profile.prayerWindowMinutes === 60 ? '1h' : '1.5h'
                      } window)`}
                </p>
              </div>
            </div>

            <div className="streak-numbers-row">
              <div>
                <span className="streak-big-num">{metrics.prayerOnTimeConsecutive}</span>
                <span className="streak-unit">
                  on-time · {metrics.prayerStreakDaysCurrent}d
                </span>
              </div>
              <div className="streak-best-pill">Best: {metrics.prayerStreakDaysLongest}d</div>
            </div>
          </article>

          {/* Night Sunnah Streak */}
          <article className="streak-card streak-card-night">
            <div className="streak-card-header">
              <span className="streak-icon-wrap streak-icon-moon">
                <Moon size={20} />
              </span>
              <div>
                <h3 className="streak-title">Night Sunnah Streak</h3>
                <p className="streak-sub">
                  {metrics.nightSunnahCompletedToday
                    ? 'Tonight’s Sunnah verses completed!'
                    : prayerSchedule.isNightWindow
                      ? `${completedRequiredNightCount} of ${requiredNightIds.length} completed tonight`
                      : `Unlocks at Maghrib (${prayerSchedule.maghribTimeLabel})`}
                </p>
              </div>
            </div>

            <div className="streak-numbers-row">
              <div>
                <span className="streak-big-num">{metrics.nightStreakCurrent}</span>
                <span className="streak-unit">
                  {metrics.nightStreakCurrent === 1 ? 'night' : 'nights'}
                </span>
              </div>
              <div className="streak-best-pill">Best: {metrics.nightStreakLongest}n</div>
            </div>
          </article>

          {/* Weekly Jumu'ah Streak */}
          <article className="streak-card streak-card-weekly">
            <div className="streak-card-header">
              <span className="streak-icon-wrap streak-icon-weekly">
                <Calendar size={20} />
              </span>
              <div>
                <h3 className="streak-title">Weekly Jumu'ah Streak</h3>
                <p className="streak-sub">
                  {metrics.weeklyJumuahCompletedThisWeek
                    ? 'Surah Al-Kahf completed this Jumu’ah!'
                    : prayerSchedule.isJumuahWindow
                      ? `Active now · ${completedRequiredWeeklyCount}/${requiredWeeklyIds.length} done`
                      : `Next: ${prayerSchedule.nextJumuahLabel}`}
                </p>
              </div>
            </div>

            <div className="streak-numbers-row">
              <div>
                <span className="streak-big-num">{metrics.weeklyStreakCurrent}</span>
                <span className="streak-unit">
                  {metrics.weeklyStreakCurrent === 1 ? 'week' : 'weeks'}
                </span>
              </div>
              <div className="streak-best-pill">Best: {metrics.weeklyStreakLongest}w</div>
            </div>
          </article>
        </div>

        {/* 30-Day Consistency & Missed Days Calendar */}
        <article className="consistency-card">
          <div className="consistency-header">
            <div>
              <h3 className="streak-title">Last 30 Days Consistency</h3>
              <p className="streak-sub">
                Tracks active reading days, Night Sunnah nights, and any missed days
              </p>
            </div>

            {metrics.missedDaysLast30 > 0 ? (
              <span className="missed-badge">
                <AlertTriangle size={13} />
                <span>
                  {metrics.missedDaysLast30}{' '}
                  {metrics.missedDaysLast30 === 1 ? 'missed day' : 'missed days'}
                </span>
              </span>
            ) : metrics.activeDaysCount > 0 ? (
              <span className="completed-pill">
                <CheckCircle2 size={13} /> 0 missed days
              </span>
            ) : null}
          </div>

          <div className="calendar-30-grid" role="list" aria-label="30-day reading history">
            {metrics.last30Days.map((cell) => {
              const titleText =
                cell.status === 'completed'
                  ? `${cell.date}: ${formatHasanat(cell.hasanat)} Hasanat (${cell.letters} letters)${
                      cell.nightSunnahMet ? ' · Night Sunnah ✓' : ''
                    }`
                  : cell.status === 'missed'
                    ? `${cell.date}: Missed day (0 recited)`
                    : cell.status === 'today-pending'
                      ? `${cell.date} (Today): Not yet recited`
                      : `${cell.date}: Before tracking started`;

              return (
                <div
                  key={cell.date}
                  role="listitem"
                  className={`cal-cell cal-cell-${cell.status}`}
                  title={titleText}
                >
                  <span className="cal-day-num">{cell.dayOfMonth}</span>
                  {cell.status === 'completed' && (
                    <span className="cal-mini-hasanat">
                      {formatHasanatCompact(cell.hasanat)}
                    </span>
                  )}
                  {cell.status === 'missed' && <span className="cal-missed-dot" />}
                  {cell.nightSunnahMet && (
                    <Moon size={9} className="cal-night-star" aria-label="Night Sunnah completed" />
                  )}
                </div>
              );
            })}
          </div>

          <div className="calendar-legend">
            <span className="legend-item">
              <span className="legend-swatch swatch-done" /> Read
            </span>
            <span className="legend-item">
              <span className="legend-swatch swatch-missed" /> Missed day
            </span>
            <span className="legend-item">
              <span className="legend-swatch swatch-today" /> Today
            </span>
            <span className="legend-item">
              <Moon size={11} className="legend-moon-icon" /> Night Sunnah done
            </span>
          </div>
        </article>
      </section>

      {/* Weekly Jumu'ah Sunnah Routine (Shown Strictly Thu Maghrib -> Fri Maghrib) */}
      {prayerSchedule.isJumuahWindow && (
        <section className="weekly-sunnah-section" aria-label="Weekly Jumu'ah Sunnah Routine">
          <div className="night-sunnah-header">
            <div>
              <div className="weekly-eyebrow">
                <Sparkles size={13} />
                <span>Weekly Jumu'ah Sunnah · Active Until Friday Maghrib</span>
              </div>
              <h2 className="section-heading">Friday (Jumu'ah) Chapters & Surah Al-Kahf</h2>
              <p className="section-subheading">
                Illuminate the week between two Fridays with Surah Al-Kahf and optional Sunnah
                Friday chapters.
              </p>
            </div>

            <div className="night-header-controls">
              <div className="filter-tabs" role="tablist" aria-label="Weekly Jumu'ah Streak Goal">
                {(
                  [
                    ['essential', 'Essential (Al-Kahf)'],
                    ['complete', 'Full Jumu’ah (5 Surahs)'],
                  ] as Array<[WeeklyGoalPreset, string]>
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    type="button"
                    role="tab"
                    aria-selected={profile.weeklyGoalPreset === preset}
                    className={`filter-tab ${
                      profile.weeklyGoalPreset === preset ? 'filter-tab-active' : ''
                    }`}
                    onClick={() => onUpdateProfile({ weeklyGoalPreset: preset })}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => onStartWeeklyJumuah()}
              >
                <Play size={14} fill="currentColor" />
                <span>Start Jumu'ah Reading</span>
              </button>
            </div>
          </div>

          <div className="night-sunnah-grid">
            {WEEKLY_JUMUAH_ITEMS.map((item) => {
              const isCompleted = metrics.currentWeekLog.completedIds.includes(item.id);
              const isRequired = requiredWeeklyIds.includes(item.id);
              const estHasanat = item.estimatedLetters * HASANAT_PER_LETTER;

              return (
                <article
                  key={item.id}
                  className={`night-item-card ${isCompleted ? 'night-item-done' : ''}`}
                >
                  <div className="night-item-top">
                    <button
                      type="button"
                      className="surah-check-btn"
                      onClick={() => onToggleWeeklyItem(item.id)}
                      title={
                        isCompleted
                          ? 'Mark as unread for this Jumu’ah'
                          : 'Mark as recited this Jumu’ah (+Hasanat)'
                      }
                      aria-label={
                        isCompleted
                          ? `Unmark ${item.title}`
                          : `Mark ${item.title} completed this Jumu'ah`
                      }
                    >
                      {isCompleted ? (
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
                        {!isRequired && <span className="night-optional-pill">Optional</span>}
                      </div>
                      <p className="night-item-virtue">{item.virtueNote}</p>
                    </div>

                    <button
                      type="button"
                      className="btn-secondary btn-sm night-read-btn"
                      onClick={() => onStartWeeklyJumuah(item.id)}
                    >
                      <Play size={13} fill="currentColor" />
                      <span>Read</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Daily Prayer-Aware Sunnah Routines (Post-Fard, Morning/Evening, Al-Imran, Kafirun/Ikhlas, Al-Ikhlas x10) */}
      <DailySunnahSection
        schedule={prayerSchedule}
        completedIds={metrics.todayLog.dailyRoutineCompletedIds ?? []}
        repeatsById={metrics.todayLog.dailyRoutineRepeats ?? {}}
        postFardAdhkarCompleted={metrics.todayLog.postFardAdhkarCompleted ?? []}
        onToggleDailyRoutine={onToggleDailyRoutine}
        onIncrementDailyRoutine={onIncrementDailyRoutine}
        onOpenDailyReader={onOpenDailyReader}
        onOpenPostFardAdhkar={onOpenPostFardAdhkar}
      />

      {/* Before-Sleep Night Sunnah Routine Checklist — Strictly Visible Maghrib -> Fajr ONLY */}
      {prayerSchedule.isNightWindow && (
        <section className="night-sunnah-section" aria-label="Before-Sleep Sunnah Verses">
          <div className="night-sunnah-header">
            <div>
              <div className="night-eyebrow">
                <Moon size={13} />
                <span>
                  Before-Sleep Sunnah Routine · Active Until Fajr ({prayerSchedule.fajrTimeLabel})
                </span>
              </div>
              <h2 className="section-heading">Night Protection Verses & Chapters</h2>
              <p className="section-subheading">
                Complete your nightly Sunnah recitations before sleeping to earn Hasanat and grow
                your Night Sunnah Streak.
              </p>
            </div>

            <div className="night-header-controls">
              <div className="filter-tabs" role="tablist" aria-label="Night Sunnah Streak Goal">
                {(
                  [
                    ['core', 'Core 5 Verses'],
                    ['complete', 'All 7 (+ Mulk & Sajdah)'],
                  ] as Array<[NightSunnahGoalPreset, string]>
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    type="button"
                    role="tab"
                    aria-selected={profile.nightGoalPreset === preset}
                    className={`filter-tab ${
                      profile.nightGoalPreset === preset ? 'filter-tab-active' : ''
                    }`}
                    onClick={() => onUpdateProfile({ nightGoalPreset: preset })}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={onOpenBedtimeDuas}
              >
                <Sparkles size={14} />
                <span>
                  {metrics.todayLog.bedtimeDuasCompleted
                    ? 'Bedtime Duas ✓'
                    : 'Bedtime Duas (7)'}
                </span>
              </button>

              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => onStartNightSunnah()}
              >
                <Play size={14} fill="currentColor" />
                <span>Start Guided Reading</span>
              </button>
            </div>
          </div>

          <div className="night-sunnah-grid">
            {NIGHT_SUNNAH_ITEMS.map((item) => {
              const isCompleted = metrics.todayLog.nightSunnahCompletedIds.includes(item.id);
              const repeatsDone = metrics.todayLog.nightSunnahRepeats[item.id] ?? 0;
              const isRequired = requiredNightIds.includes(item.id);
              const estHasanat = item.estimatedLetters * item.recommendedRepeats * HASANAT_PER_LETTER;

              return (
                <article
                  key={item.id}
                  className={`night-item-card ${isCompleted ? 'night-item-done' : ''}`}
                >
                  <div className="night-item-top">
                    <button
                      type="button"
                      className="surah-check-btn"
                      onClick={() => onToggleNightItem(item.id)}
                      title={
                        isCompleted
                          ? 'Mark as unread for tonight'
                          : 'Mark as recited tonight (+Hasanat)'
                      }
                      aria-label={
                        isCompleted
                          ? `Unmark ${item.title}`
                          : `Mark ${item.title} completed tonight`
                      }
                    >
                      {isCompleted ? (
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
                            {repeatsDone}/{item.recommendedRepeats}×
                          </span>
                        )}
                        {!isRequired && <span className="night-optional-pill">Optional</span>}
                      </div>
                      <p className="night-item-virtue">{item.virtueNote}</p>
                    </div>

                    <button
                      type="button"
                      className="btn-secondary btn-sm night-read-btn"
                      onClick={() => onStartNightSunnah(item.id)}
                    >
                      <Play size={13} fill="currentColor" />
                      <span>Read</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Bedtime Web Push Reminders & PWA Soft Focus Lock-In */}
      <BedtimeReminderCard
        prefs={reminderPrefs}
        userId={userId}
        onUpdatePrefs={onUpdateReminderPrefs}
        onStartFocusSession={onStartFocusSession}
      />
    </div>
  );
};
