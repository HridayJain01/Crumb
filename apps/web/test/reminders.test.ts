import { describe, expect, it } from 'vitest';
import { DEFAULT_REMINDERS, dueReminder } from '../src/lib/reminders';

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
