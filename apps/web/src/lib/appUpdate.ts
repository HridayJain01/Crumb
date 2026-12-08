import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

/*
 * App updates. The Android app and the installed PWA both run the deployed site through a
 * service worker, so a new version arrives as a new worker, not a new APK. We look for one
 * when the app opens, whenever it comes back to the foreground, and every 30 minutes while
 * it stays open, then show a "new version" bar; tapping Refresh switches over and reloads.
 */

const CHECK_EVERY_MS = 30 * 60 * 1000;

let ready = false;
let apply: ((reload?: boolean) => Promise<void>) | null = null;
const listeners = new Set<() => void>();

function setReady(next: boolean) {
  ready = next;
  listeners.forEach((l) => l());
}

export function startUpdateChecks() {
  if (!('serviceWorker' in navigator)) return;
  apply = registerSW({
    onNeedRefresh: () => setReady(true),
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => {
        if (registration.installing || !navigator.onLine) return;
        void registration.update().catch(() => undefined);
      };
      window.setInterval(check, CHECK_EVERY_MS);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
      window.addEventListener('online', check);
    },
  });
}

/** True once a new version is downloaded and waiting. */
export function useUpdateReady(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => ready,
  );
}

export function applyUpdate() {
  setReady(false);
  // The new worker takes over and the page reloads itself; if that never happens (say the
  // page was not yet under a worker's control), reload anyway so the tap always does something.
  window.setTimeout(() => window.location.reload(), 2500);
  if (apply) void apply(true);
}

export function dismissUpdate() {
  setReady(false);
}
