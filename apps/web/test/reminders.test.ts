import { describe, expect, it } from 'vitest';
import { DEFAULT_REMINDERS, dueReminder, upcomingReminders } from '../src/lib/reminders';

const on = { ...DEFAULT_REMINDERS, enabled: true }; // 08:30, 13:00, 20:00
const none = new Set<string>();
const at = (h: number, m = 0) => h * 60 + m;

describe('dueReminder', () => {
  it('fires a meal at or after its time, within the window', () => {
    expect(dueReminder(on, at(8, 29), none, none)).toBeNull();
    expect(dueReminder(on, at(8, 30), none, none)).toBe('breakfast');
    expect(dueReminder(on, at(13, 5), none, none)).toBe('lunch');
  });
  it('skips logged, already-fired, stale, or disabled', () => {
    expect(dueReminder(on, at(13, 5), new Set(['lunch']), none)).toBeNull();
    expect(dueReminder(on, at(13, 5), none, new Set(['lunch']))).toBeNull();
    expect(dueReminder(on, at(23, 30), none, none)).toBeNull();
    expect(dueReminder(DEFAULT_REMINDERS, at(8, 30), none, none)).toBeNull();
  });
});

describe('upcomingReminders', () => {
  const now = new Date(2026, 11, 4, 12, 0); // Fri 4 Dec, noon local
  it('plans the rest of today, skipping logged meals, then every meal ahead', () => {
    const next = upcomingReminders(on, now, new Set(['dinner']), 2);
    expect(next.map((r) => `${r.at.getDate()} ${r.meal}`)).toEqual([
      '4 lunch',
      '5 breakfast',
      '5 lunch',
      '5 dinner',
    ]);
    expect(next[0]!.at.getHours()).toBe(13);
    expect(next[0]!.id).toBe(2612041);
  });
  it('gives each day and meal its own id, and nothing when off', () => {
    const ids = upcomingReminders(on, now, none).map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(2 + 13 * 3); // lunch + dinner today, then 13 full days
    expect(upcomingReminders(DEFAULT_REMINDERS, now, none)).toEqual([]);
  });
});
