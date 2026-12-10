import { describe, expect, it } from 'vitest';
import { earliestBackfillDay, parseDateParam, typicalLoggedAt } from '../src/lib/time';

describe('parseDateParam', () => {
  const today = '2026-12-09';

  it('accepts a past day within the logging window', () => {
    expect(parseDateParam('2026-12-08', today)).toBe('2026-12-08');
    expect(parseDateParam(earliestBackfillDay(today), today)).toBe(earliestBackfillDay(today));
  });

  it('falls back to today for missing, malformed, impossible or future days', () => {
    expect(parseDateParam(null, today)).toBe(today);
    expect(parseDateParam('yesterday', today)).toBe(today);
    expect(parseDateParam('2026-02-30', today)).toBe(today);
    expect(parseDateParam('2026-12-10', today)).toBe(today);
  });

  it('limits logging to 90 days back unless a wider window is given', () => {
    expect(earliestBackfillDay(today)).toBe('2026-09-10');
    expect(parseDateParam('2026-09-09', today)).toBe(today);
    expect(parseDateParam('2025-01-01', today, '1900-01-01')).toBe('2025-01-01');
  });
});

describe('typicalLoggedAt', () => {
  it('places a backdated meal at a typical local time on that day, in order', () => {
    const dinner = new Date(typicalLoggedAt('2026-12-08', 'dinner'));
    expect([dinner.getFullYear(), dinner.getMonth() + 1, dinner.getDate()]).toEqual([2026, 12, 8]);
    expect([dinner.getHours(), dinner.getMinutes()]).toEqual([20, 30]);
    expect(
      typicalLoggedAt('2026-12-08', 'breakfast') < typicalLoggedAt('2026-12-08', 'lunch'),
    ).toBe(true);
    expect(typicalLoggedAt('2026-12-08', 'lunch', 1) > typicalLoggedAt('2026-12-08', 'lunch')).toBe(
      true,
    );
  });
});
