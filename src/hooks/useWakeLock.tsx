import { useEffect } from 'react';

/** Keep the screen from sleeping while active, where the browser allows it. */
export const useWakeLock = (active: boolean) => {
  useEffect(() => {
    if (!active) return;

    let stopped = false;
    let lock: WakeLockSentinel | null = null;

    const acquire = async () => {
      try {
        const granted = await navigator.wakeLock.request('screen');
        if (stopped) await granted.release();
        else lock = granted;
      } catch {
        // Unsupported, or refused (low battery, say). The clock works without it.
      }
    };

    // The browser drops the lock whenever the page is hidden.
    const acquireWhenVisible = () => {
      if (document.visibilityState === 'visible') void acquire();
    };

    acquireWhenVisible();
    document.addEventListener('visibilitychange', acquireWhenVisible);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', acquireWhenVisible);
      void lock?.release();
    };
  }, [active]);
};
