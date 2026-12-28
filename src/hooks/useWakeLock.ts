import { useEffect, useRef, useState } from 'react';

interface WakeLockState {
  supported: boolean;
  active: boolean;
}

/**
 * Keeps the screen awake via the Screen Wake Lock API while playback is active.
 * Automatically re-acquires the lock when returning to the tab.
 */
export function useWakeLock(shouldKeepAwake: boolean): WakeLockState {
  const supported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator && Boolean(navigator.wakeLock);
  const [active, setActive] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!supported) return;

    let cancelled = false;

    const releaseLock = async () => {
      const sentinel = sentinelRef.current;
      sentinelRef.current = null;
      if (sentinel) {
        try {
          await sentinel.release();
        } catch {
          // Sentinel may already be released
        }
      }
      if (!cancelled) {
        setActive(false);
      }
    };

    const requestLock = async () => {
      if (!shouldKeepAwake || document.visibilityState !== 'visible') return;
      if (sentinelRef.current) return;
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        sentinelRef.current = sentinel;
        setActive(true);
        sentinel.addEventListener('release', () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
          }
          if (!cancelled) {
            setActive(false);
          }
        });
      } catch {
        if (!cancelled) {
          setActive(false);
        }
      }
    };

    if (shouldKeepAwake) {
      void requestLock();
    } else {
      void releaseLock();
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && shouldKeepAwake) {
        void requestLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void releaseLock();
    };
  }, [shouldKeepAwake, supported]);

  return { supported, active };
}
