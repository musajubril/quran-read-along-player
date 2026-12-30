import { supabase } from '../lib/supabase';

const REMINDER_STORAGE_KEY = 'quran_night_reminder_prefs_v1';

export interface NightReminderPrefs {
  enabled: boolean;
  time: string; // HH:MM (24h), e.g. "22:00"
  timezone: string;
  focusMinutes: number;
}

export function loadNightReminderPrefs(): NightReminderPrefs {
  const defaultTz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      : 'UTC';

  try {
    const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!raw) {
      return { enabled: false, time: '22:00', timezone: defaultTz, focusMinutes: 15 };
    }
    const parsed = JSON.parse(raw) as Partial<NightReminderPrefs>;
    return {
      enabled: Boolean(parsed.enabled),
      time: typeof parsed.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time) ? parsed.time : '22:00',
      timezone: typeof parsed.timezone === 'string' && parsed.timezone ? parsed.timezone : defaultTz,
      focusMinutes:
        typeof parsed.focusMinutes === 'number' && parsed.focusMinutes >= 3
          ? parsed.focusMinutes
          : 15,
    };
  } catch {
    return { enabled: false, time: '22:00', timezone: defaultTz, focusMinutes: 15 };
  }
}

export function saveNightReminderPrefs(prefs: NightReminderPrefs): void {
  try {
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function supportsWebPush(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIosBrowserWithoutPwaInstall(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && !isStandalone;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Registers the Service Worker (if needed), requests Notification permission,
 * subscribes to VAPID Web Push, and saves the subscription to Supabase if signed in.
 */
export async function subscribeToBedtimePush(
  prefs: NightReminderPrefs,
  userId?: string | null
): Promise<PushSubscription> {
  if (!supportsWebPush()) {
    throw new Error('Your browser does not support Web Push notifications.');
  }

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
  if (!vapidPublicKey) {
    throw new Error('VAPID public key is not configured.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission was declined. Allow notifications in browser settings.');
  }

  let registration = await navigator.serviceWorker.getRegistration();
  if (!registration) {
    registration = await navigator.serviceWorker.register('/sw.js');
  }
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
  }

  const subJson = subscription.toJSON();
  if (userId && supabase && subJson.endpoint && subJson.keys?.p256dh && subJson.keys?.auth) {
    await supabase.from('push_subscriptions').upsert(
      {
        user_id: userId,
        endpoint: subJson.endpoint,
        p256dh: subJson.keys.p256dh,
        auth: subJson.keys.auth,
        reminder_time: prefs.time,
        timezone: prefs.timezone,
        enabled: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    );
  }

  return subscription;
}

export async function unsubscribeFromBedtimePush(userId?: string | null): Promise<void> {
  if (!supportsWebPush()) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) {
    const endpoint = subscription.endpoint;
    await subscription.unsubscribe();
    if (userId && supabase) {
      await supabase
        .from('push_subscriptions')
        .update({ enabled: false, updated_at: new Date().toISOString() })
        .eq('endpoint', endpoint);
    }
  }
}

/**
 * Triggers an immediate test Web Push notification via /api/push-test (or local SW notification in dev).
 */
export async function sendTestBedtimePush(subscription: PushSubscription): Promise<void> {
  const subJson = subscription.toJSON();
  const title = '🌙 Bedtime Duas & Night Sunnah';
  const body =
    '“Bismika Allahumma amootu wa ahyaa” — Tap to open your Before-Sleep Duas, Tasbih (33/33/34), Ayatul Kursi & Three Quls.';
  const url = '/?view=bedtime-duas';

  try {
    const res = await fetch('/api/push-test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subJson,
        title,
        body,
        url,
      }),
    });
    if (res.ok) return;
  } catch {
    // Fallback to direct local SW notification when running vite dev without Vercel serverless runtime
  }

  const registration = await navigator.serviceWorker.getRegistration();
  if (registration) {
    await registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      data: { url },
    });
  }
}

/**
 * Generates and downloads a recurring nightly .ics calendar reminder (works natively on iOS/Android/Desktop).
 */
export function downloadNightlyCalendarIcs(timeHHMM: string): void {
  const [hh, mm] = timeHHMM.split(':').map((v) => String(Number(v) || 0).padStart(2, '0'));
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const dtStart = `${y}${m}${d}T${hh}${mm}00`;
  const endMin = (Number(mm) + 15) % 60;
  const endHour = (Number(hh) + Math.floor((Number(mm) + 15) / 60)) % 24;
  const dtEnd = `${y}${m}${d}T${String(endHour).padStart(2, '0')}${String(endMin).padStart(2, '0')}00`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Quran Read-Along Player//Night Sunnah Reminder//EN',
    'BEGIN:VEVENT',
    `UID:night-sunnah-${Date.now()}@quran-read-along-player.vercel.app`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:Bedtime Duas & Night Sunnah Quran (Before Sleep)',
    'DESCRIPTION:Recite your Before-Sleep Duas (Bismika Allahumma amootu wa ahyaa, Tasbih 33/33/34), Ayatul Kursi (2:255), Last 2 verses of Al-Baqarah (2:285-286), Three Quls (3x), Al-Mulk & As-Sajdah. Open: https://quran-read-along-player.vercel.app/?view=bedtime-duas',
    'URL:https://quran-read-along-player.vercel.app/?view=bedtime-duas',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Time for your Before-Sleep Sunnah Quran verses',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'quran-night-sunnah-reminder.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
