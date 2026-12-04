import type { DateKey, MealType } from './schemas/common';
import { MEAL_LABEL } from './dates';

/*
 * Meal reminders as a calendar file. A PWA can't schedule notifications without a push
 * server, but every phone's calendar can: one daily repeating event per meal, alerting
 * at its start. Times are "floating" (no zone), so they follow the phone's local time.
 */

export const DEFAULT_MEAL_HOURS: Partial<Record<MealType, number>> = {
  breakfast: 8,
  lunch: 13,
  dinner: 20,
};

export function mealRemindersIcs(
  hours: Partial<Record<MealType, number>>,
  start: DateKey,
  appUrl: string,
): string {
  const day = start.replace(/-/g, '');
  const stamp = `${day}T000000Z`;
  const events = Object.entries(hours).flatMap(([meal, hour]) => {
    if (hour === undefined) return [];
    const h = String(Math.round(hour)).padStart(2, '0');
    const label = MEAL_LABEL[meal as MealType];
    return [
      'BEGIN:VEVENT',
      `UID:crumb-${meal}-reminder@crumb`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${day}T${h}0000`,
      'DURATION:PT5M',
      'RRULE:FREQ=DAILY',
      `SUMMARY:Log ${label.toLowerCase()} in Crumb`,
      `URL:${appUrl}`,
      `DESCRIPTION:${appUrl}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:Log ${label.toLowerCase()}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    ];
  });
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Crumb//Meal reminders//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
}
