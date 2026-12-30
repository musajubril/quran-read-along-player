import React, { useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Lock,
  Send,
  Smartphone,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  downloadNightlyCalendarIcs,
  isIosBrowserWithoutPwaInstall,
  sendTestBedtimePush,
  subscribeToBedtimePush,
  supportsWebPush,
  unsubscribeFromBedtimePush,
  type NightReminderPrefs,
} from '../services/pushNotifications';

interface BedtimeReminderCardProps {
  prefs: NightReminderPrefs;
  userId: string | null;
  onUpdatePrefs: (patch: Partial<NightReminderPrefs>) => void;
  onStartFocusSession: (
    minutes: number,
    target: 'continue' | 'night-sunnah' | 'bedtime-duas'
  ) => void;
}

const REMINDER_TIME_OPTIONS = [
  { value: '20:30', label: '8:30 PM' },
  { value: '21:00', label: '9:00 PM' },
  { value: '21:30', label: '9:30 PM' },
  { value: '22:00', label: '10:00 PM' },
  { value: '22:30', label: '10:30 PM' },
  { value: '23:00', label: '11:00 PM' },
  { value: '23:30', label: '11:30 PM' },
];

const FOCUS_DURATION_OPTIONS = [
  { value: '5', label: '5 minutes' },
  { value: '10', label: '10 minutes' },
  { value: '15', label: '15 minutes' },
  { value: '20', label: '20 minutes' },
  { value: '30', label: '30 minutes' },
];

export const BedtimeReminderCard: React.FC<BedtimeReminderCardProps> = ({
  prefs,
  userId,
  onUpdatePrefs,
  onStartFocusSession,
}) => {
  const [isBusy, setIsBusy] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [focusTarget, setFocusTarget] = useState<'continue' | 'night-sunnah' | 'bedtime-duas'>(
    'bedtime-duas'
  );
  const [showAutomationGuide, setShowAutomationGuide] = useState(false);

  const pushSupported = supportsWebPush();
  const needsIosInstall = isIosBrowserWithoutPwaInstall();

  const handleTogglePush = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsBusy(true);
    try {
      if (prefs.enabled) {
        await unsubscribeFromBedtimePush(userId);
        onUpdatePrefs({ enabled: false });
        setStatusMsg('Bedtime push notifications turned off.');
      } else {
        await subscribeToBedtimePush({ ...prefs, enabled: true }, userId);
        onUpdatePrefs({ enabled: true });
        setStatusMsg(
          `Bedtime reminders enabled for ${prefs.time} (${prefs.timezone}).`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to update push notification settings.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleSendTest = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsTesting(true);
    try {
      const sub = await subscribeToBedtimePush({ ...prefs, enabled: true }, userId);
      if (!prefs.enabled) onUpdatePrefs({ enabled: true });
      await sendTestBedtimePush(sub);
      setStatusMsg('Test notification dispatched! Check your system notifications.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not send test notification.'
      );
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <section className="reminders-focus-grid" aria-label="Bedtime Reminders and Focus Lock-In">
      {/* Left: Bedtime Sunnah Web Push Reminders */}
      <article className="reminder-card">
        <div className="reminder-card-header">
          <span className="streak-icon-wrap streak-icon-moon">
            <Bell size={19} />
          </span>
          <div>
            <h3 className="streak-title">Bedtime Duas & Night Sunnah Reminders</h3>
            <p className="streak-sub">
              Pushes your before-sleep duas (“Bismika Allahumma amootu wa ahyaa”) & opens straight
              into Bedtime Duas and Night Surahs
            </p>
          </div>
        </div>

        <div className="reminder-controls-row">
          <div className="reel-field flex-1">
            <span className="dash-editor-label">Nightly Reminder Time</span>
            <Select
              value={prefs.time}
              onValueChange={(time) => {
                onUpdatePrefs({ time });
                if (prefs.enabled) {
                  void subscribeToBedtimePush({ ...prefs, time }, userId).catch(() => {});
                }
              }}
            >
              <SelectTrigger className="w-full" aria-label="Bedtime reminder time">
                <SelectValue placeholder="Choose bedtime" />
              </SelectTrigger>
              <SelectContent>
                {REMINDER_TIME_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label} ({prefs.timezone})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {needsIosInstall && (
          <p className="reminder-hint-note">
            <Smartphone size={14} />
            <span>
              On iPhone/iPad, tap <strong>Share → Add to Home Screen</strong> first to unlock
              iOS Web Push notifications.
            </span>
          </p>
        )}

        {errorMsg && (
          <div className="inline-alert" role="alert">
            <AlertCircle size={15} />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div className="auth-success-box" role="status">
            <CheckCircle2 size={15} />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="reminder-actions-row">
          <button
            type="button"
            className={prefs.enabled ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
            disabled={!pushSupported || isBusy}
            onClick={() => void handleTogglePush()}
          >
            {isBusy ? (
              <Loader2 size={14} className="animate-spin" />
            ) : prefs.enabled ? (
              <BellOff size={14} />
            ) : (
              <Bell size={14} />
            )}
            <span>
              {prefs.enabled ? 'Disable Push' : 'Enable Bedtime Push'}
            </span>
          </button>

          {pushSupported && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={isTesting}
              onClick={() => void handleSendTest()}
            >
              {isTesting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              <span>Test Push Now</span>
            </button>
          )}

          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => downloadNightlyCalendarIcs(prefs.time)}
            title="Download recurring daily calendar reminder (.ics)"
          >
            <CalendarPlus size={14} />
            <span>Add to Calendar (.ics)</span>
          </button>
        </div>
      </article>

      {/* Right: PWA Soft Focus Lock-In Session */}
      <article className="reminder-card focus-card">
        <div className="reminder-card-header">
          <span className="streak-icon-wrap streak-icon-focus">
            <Lock size={19} />
          </span>
          <div>
            <h3 className="streak-title">Quran Focus Lock-In (PWA)</h3>
            <p className="streak-sub">
              Fullscreen distraction-free reading with Wake Lock and countdown timer
            </p>
          </div>
        </div>

        <div className="focus-config-grid">
          <div className="reel-field">
            <span className="dash-editor-label">Duration</span>
            <Select
              value={String(prefs.focusMinutes)}
              onValueChange={(v) => onUpdatePrefs({ focusMinutes: Number(v) || 15 })}
            >
              <SelectTrigger className="w-full" aria-label="Focus lock-in duration">
                <SelectValue placeholder="Duration" />
              </SelectTrigger>
              <SelectContent>
                {FOCUS_DURATION_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="reel-field">
            <span className="dash-editor-label">Open Directly Into</span>
            <Select
              value={focusTarget}
              onValueChange={(v) =>
                setFocusTarget(v as 'continue' | 'night-sunnah' | 'bedtime-duas')
              }
            >
              <SelectTrigger className="w-full" aria-label="Focus session target">
                <SelectValue placeholder="Target" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bedtime-duas">Bedtime Duas → Night Sunnah</SelectItem>
                <SelectItem value="night-sunnah">Night Sunnah Verses</SelectItem>
                <SelectItem value="continue">Continue Reading Bookmark</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="reminder-actions-row">
          <button
            type="button"
            className="btn-continue btn-sm"
            onClick={() => onStartFocusSession(prefs.focusMinutes, focusTarget)}
          >
            <Lock size={15} />
            <span>Start {prefs.focusMinutes}-Min Focus Lock-In</span>
          </button>

          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => setShowAutomationGuide((v) => !v)}
          >
            <Smartphone size={14} />
            <span>Auto-Open Setup</span>
            {showAutomationGuide ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        {showAutomationGuide && (
          <div className="focus-guide-box">
            <p className="focus-guide-title">
              Auto-Open & Block Distractions on iPhone / Android Today:
            </p>
            <ol className="focus-guide-list">
              <li>
                <strong>iPhone (Apple Shortcuts):</strong> Open <em>Shortcuts → Automation → + →
                Time of Day</em> ({prefs.time} Daily) → Add Action <strong>Set Focus</strong>{' '}
                (Do Not Disturb) + Add Action <strong>Open URL</strong>:{' '}
                <code>https://quran-read-along-player.vercel.app/?view=bedtime-duas</code>.
              </li>
              <li>
                <strong>Android (Modes & Routines):</strong> Open <em>Settings → Modes &
                Routines</em> → Schedule {prefs.time} → Restrict distracting apps + Open installed
                Quran Read-Along PWA.
              </li>
            </ol>
          </div>
        )}
      </article>
    </section>
  );
};
