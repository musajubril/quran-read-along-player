import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as typeof import('web-push');

interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export default async function handler(
  req: {
    method?: string;
    body?: { subscription?: PushSubscriptionPayload; title?: string; body?: string; url?: string };
  },
  res: {
    setHeader: (name: string, value: string) => void;
    status: (code: number) => {
      json: (body: unknown) => void;
      end: () => void;
    };
  }
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const publicKey = process.env.VITE_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject =
    process.env.VAPID_SUBJECT || 'mailto:reminders@quran-read-along-player.vercel.app';

  if (!publicKey || !privateKey) {
    res.status(500).json({ error: 'VAPID keys are not configured on the server.' });
    return;
  }

  const subscription = req.body?.subscription;
  if (
    !subscription ||
    typeof subscription.endpoint !== 'string' ||
    !subscription.keys?.p256dh ||
    !subscription.keys?.auth
  ) {
    res.status(400).json({ error: 'Invalid PushSubscription payload.' });
    return;
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);

    const payload = JSON.stringify({
      title: req.body?.title || 'Before-Sleep Sunnah Reminder',
      body:
        req.body?.body ||
        'Peaceful reminder: recite Ayatul Kursi, the last 2 verses of Al-Baqarah, and the Three Quls before sleeping.',
      url: req.body?.url || '/?view=night-sunnah',
    });

    await webpush.sendNotification(subscription, payload);
    res.status(200).json({ ok: true });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to deliver Web Push notification.',
    });
  }
}
