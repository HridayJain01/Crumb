import type { MealType } from '@crumb/core';

/*
 * Meal reminders. Notifications belong to a device, so settings live in localStorage, not
 * Firestore. A reminder fires once per day, only if that meal isn't logged yet, and only
 * within a few hours of its time (opening the app at night won't replay the morning).
 * ponytail: fires only while the app is open or recently backgrounded; true closed-app
 * reminders need web push (FCM + a scheduler) — add when users ask for it.
 */

export type ReminderMeal = Exclude<MealType, 'snack'>;
export interface ReminderSettings {
  enabled: boolean;
  times: Record<ReminderMeal, string>; // "HH:MM" local
}

const KEY = 'crumb.reminders';
const FIRED_KEY = 'crumb.reminders.fired';
const WINDOW_MIN = 180;

export const DEFAULT_REMINDERS: ReminderSettings = {
  enabled: false,
  times: { breakfast: '08:30', lunch: '13:00', dinner: '20:00' },
};

export const notificationsSupported = () =>
  typeof Notification !== 'undefined' && 'serviceWorker' in navigator;

export function loadReminders(): ReminderSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as ReminderSettings | null;
    return raw
      ? { ...DEFAULT_REMINDERS, ...raw, times: { ...DEFAULT_REMINDERS.times, ...raw.times } }
      : DEFAULT_REMINDERS;
  } catch {
    return DEFAULT_REMINDERS;
  }
}

export function saveReminders(s: ReminderSettings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** Which meal reminder is due now, if any. Pure, so it is tested directly. */
export function dueReminder(
  s: ReminderSettings,
  nowMinutes: number,
  logged: ReadonlySet<string>,
  fired: ReadonlySet<string>,
): ReminderMeal | null {
  if (!s.enabled) return null;
  for (const meal of Object.keys(s.times) as ReminderMeal[]) {
    const [h = NaN, m = NaN] = s.times[meal].split(':').map(Number);
    const at = h * 60 + m;
    if (Number.isNaN(at) || logged.has(meal) || fired.has(meal)) continue;
    if (nowMinutes >= at && nowMinutes < at + WINDOW_MIN) return meal;
  }
  return null;
}

export function firedToday(date: string): Set<string> {
  try {
    const f = JSON.parse(localStorage.getItem(FIRED_KEY) ?? 'null') as {
      date: string;
      meals: string[];
    } | null;
    return new Set(f?.date === date ? f.meals : []);
  } catch {
    return new Set();
  }
}

export function markFired(date: string, meal: string): void {
  const meals = [...firedToday(date), meal];
  localStorage.setItem(FIRED_KEY, JSON.stringify({ date, meals }));
}

/** Shows a notification through the service worker (required on Android; works on desktop too). */
export async function notify(title: string, body: string, url = '/log'): Promise<void> {
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.getRegistration();
  const opts = {
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: url,
    data: { url },
  };
  if (reg) await reg.showNotification(title, opts);
  else new Notification(title, opts);
}
