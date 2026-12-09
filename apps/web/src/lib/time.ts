import { localHour, toDateKey } from '@crumb/core';

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

export function todayKey(tz = deviceTimeZone()): string {
  return toDateKey(new Date(), tz);
}

export function hourNow(tz = deviceTimeZone()): number {
  return localHour(new Date(), tz);
}

/** "2026-10-07T13:20" local wall-clock time for the AI prompt. */
export function localTimeString(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

export function greeting(hour: number): string {
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function dayTitle(key: string, today: string): string {
  if (key === today) return 'Today';
  const d = new Date(`${key}T00:00:00Z`);
  const t = new Date(`${today}T00:00:00Z`);
  const diff = Math.round((t.getTime() - d.getTime()) / 86_400_000);
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

/** "Mon" for a YYYY-MM-DD key. */
export function weekdayShort(key: string): string {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    timeZone: 'UTC',
  });
}

/** How far back meals and activity can be logged. */
export const MAX_BACKFILL_DAYS = 90;

/**
 * A `?date=` value from the URL, accepted only if it is a real day between `earliest`
 * (by default MAX_BACKFILL_DAYS ago, the logging limit) and today; anything else means today.
 */
export function parseDateParam(
  value: string | null,
  today: string,
  earliest = earliestBackfillDay(today),
): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return today;
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== value) return today;
  if (value > today) return today;
  if (value < earliest) return today;
  return value;
}

export function earliestBackfillDay(today: string): string {
  const t = Date.parse(`${today}T00:00:00Z`) - MAX_BACKFILL_DAYS * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

const TYPICAL_MEAL_TIME: Record<'breakfast' | 'lunch' | 'snack' | 'dinner', [number, number]> = {
  breakfast: [8, 30],
  lunch: [13, 0],
  snack: [17, 0],
  dinner: [20, 30],
};

/**
 * A meal logged for an earlier day is timestamped at a typical local time for its meal
 * type on that day, so the timeline order and "usual meal" hours stay sensible.
 */
export function typicalLoggedAt(
  date: string,
  mealType: keyof typeof TYPICAL_MEAL_TIME,
  offsetMs = 0,
): string {
  const [h, m] = TYPICAL_MEAL_TIME[mealType];
  const pad = (n: number) => String(n).padStart(2, '0');
  // No offset in the string: parsed as device-local wall-clock time.
  const local = new Date(`${date}T${pad(h)}:${pad(m)}:00`);
  return new Date(local.getTime() + offsetMs).toISOString();
}
