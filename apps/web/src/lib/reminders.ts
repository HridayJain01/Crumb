import { Capacitor } from '@capacitor/core';
import type { MealType } from '@crumb/core';

/*
 * Meal reminders. Notifications belong to a device, so settings live in localStorage, not
 * Firestore. A reminder fires once per day, only if that meal isn't logged yet, and only
 * within a few hours of its time (opening the app at night won't replay the morning).
 * In the browser they fire only while the app is open or recently backgrounded (closed-app
 * reminders there need web push). In the Android app, Android itself delivers them: the next
 * two weeks are scheduled as local notifications and refreshed whenever the app opens or a
 * meal is logged, so a logged meal's reminder is cancelled.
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

/** The Android app with the local-notifications plugin (older app builds lack it). */
export const nativeReminders = () =>
  Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('LocalNotifications');

export const notificationsSupported = () =>
  nativeReminders() || (typeof Notification !== 'undefined' && 'serviceWorker' in navigator);

export const REMINDER_TEXT: Record<ReminderMeal, string> = {
  breakfast: 'What did you have for breakfast? One line is enough.',
  lunch: 'Lunch time — snap or say it in a few seconds.',
  dinner: 'Log dinner to close out your day.',
};

export const NATIVE_DAYS = 14;

/**
 * Device-local times of the next reminders: today's still-unlogged meals that are yet to come,
 * then every meal for the following days. Ids are stable per day and meal (YYMMDD·10 + meal).
 */
export function upcomingReminders(
  s: ReminderSettings,
  now: Date,
  loggedToday: ReadonlySet<string>,
  days = NATIVE_DAYS,
): { id: number; meal: ReminderMeal; at: Date }[] {
  if (!s.enabled) return [];
  const meals = Object.keys(s.times) as ReminderMeal[];
  const out: { id: number; meal: ReminderMeal; at: Date }[] = [];
  for (let d = 0; d < days; d++) {
    meals.forEach((meal, i) => {
      const [h = NaN, m = NaN] = s.times[meal].split(':').map(Number);
      if (Number.isNaN(h) || Number.isNaN(m)) return;
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h, m);
      if (at <= now || (d === 0 && loggedToday.has(meal))) return;
      const ymd = (at.getFullYear() % 100) * 10000 + (at.getMonth() + 1) * 100 + at.getDate();
      out.push({ id: ymd * 10 + i, meal, at });
    });
  }
  return out;
}

const MEAL_TITLE: Record<ReminderMeal, string> = {
  breakfast: 'Breakfast reminder',
  lunch: 'Lunch reminder',
  dinner: 'Dinner reminder',
};

/** Replaces Crumb's scheduled Android notifications with the current plan. */
export async function syncNativeReminders(
  s: ReminderSettings,
  loggedToday: ReadonlySet<string>,
): Promise<void> {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const { notifications: pending } = await LocalNotifications.getPending();
  if (pending.length) {
    await LocalNotifications.cancel({ notifications: pending.map((n) => ({ id: n.id })) });
  }
  const next = upcomingReminders(s, new Date(), loggedToday);
  if (!next.length) return;
  await LocalNotifications.schedule({
    notifications: next.map((r) => ({
      id: r.id,
      title: MEAL_TITLE[r.meal],
      body: REMINDER_TEXT[r.meal],
      // Gentle nudges don't need exact alarms (that would open Android's alarm settings).
      schedule: { at: r.at, allowWhileIdle: true },
      isExactNotification: false,
      extra: { url: '/log?mode=text' },
    })),
  });
}

/** Asks for permission: Android's own prompt in the app, the browser's elsewhere. */
export async function requestNotificationPermission(): Promise<boolean> {
  if (nativeReminders()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    return (await LocalNotifications.requestPermissions()).display === 'granted';
  }
  return (await Notification.requestPermission()) === 'granted';
}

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
