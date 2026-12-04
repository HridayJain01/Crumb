import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { MEAL_LABEL, type FoodEntryWithId } from '@crumb/core';
import { queries, useLiveQuery } from '../../data/hooks';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { todayKey } from '../../lib/time';
import {
  dueReminder,
  firedToday,
  loadReminders,
  markFired,
  notificationsSupported,
  notify,
  saveReminders,
  type ReminderMeal,
} from '../../lib/reminders';

const NUDGE: Record<ReminderMeal, string> = {
  breakfast: 'What did you have for breakfast? One line is enough.',
  lunch: 'Lunch time — snap or say it in a few seconds.',
  dinner: 'Log dinner to close out your day.',
};

/** Mounted once behind sign-in: checks every minute and when the app comes back to the front. */
export function ReminderRunner({ uid, timezone }: { uid: string; timezone: string }) {
  const [date, setDate] = useState(() => todayKey(timezone));
  const entries = useLiveQuery<FoodEntryWithId>(queries.entriesOn(uid, date), `rem:${uid}:${date}`);

  useEffect(() => {
    if (entries.loading) return;
    const logged = new Set(entries.data.map((e) => e.mealType));
    const check = () => {
      const today = todayKey(timezone);
      if (today !== date) return setDate(today);
      const now = new Date();
      const meal = dueReminder(
        loadReminders(),
        now.getHours() * 60 + now.getMinutes(),
        logged,
        firedToday(today),
      );
      if (!meal) return;
      markFired(today, meal);
      void notify(`${MEAL_LABEL[meal]} reminder`, NUDGE[meal], '/log?mode=text');
    };
    check();
    const id = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, [entries.loading, entries.data, date, timezone]);

  return null;
}

export function RemindersCard() {
  const toast = useToast();
  const [s, setS] = useState(loadReminders);
  const supported = notificationsSupported();
  const blocked = supported && Notification.permission === 'denied';

  const update = (next: typeof s) => {
    setS(next);
    saveReminders(next);
  };

  async function toggle() {
    if (s.enabled) return update({ ...s, enabled: false });
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      toast({
        message: 'Notifications are blocked. Allow them in your browser settings.',
        tone: 'warning',
      });
      return;
    }
    update({ ...s, enabled: true });
    await notify('Reminders are on', 'Crumb will nudge you if a meal isn’t logged yet.', '/');
  }

  return (
    <Card>
      <CardHeader
        title="Meal reminders"
        subtitle="A gentle nudge only if that meal isn’t logged yet"
        icon={<Bell className="size-5" />}
      />
      {!supported ? (
        <p className="text-[14px] font-semibold text-muted">
          This browser can’t show notifications. On iPhone, add Crumb to your Home Screen first.
        </p>
      ) : (
        <>
          <Button
            size="sm"
            variant={s.enabled ? 'ghost' : 'secondary'}
            disabled={blocked && !s.enabled}
            onClick={() => void toggle()}
          >
            {s.enabled ? 'Turn off' : 'Turn on reminders'}
          </Button>
          {blocked && (
            <p className="mt-2 text-[12px] font-semibold text-muted">
              Notifications are blocked for Crumb. Allow them in your browser or phone settings.
            </p>
          )}
          {s.enabled && (
            <div className="mt-3 space-y-2">
              {(Object.keys(s.times) as ReminderMeal[]).map((meal) => (
                <label
                  key={meal}
                  className="flex items-center justify-between gap-3 text-[14px] font-extrabold text-ink"
                >
                  {MEAL_LABEL[meal]}
                  <input
                    type="time"
                    value={s.times[meal]}
                    onChange={(e) =>
                      e.target.value &&
                      update({ ...s, times: { ...s.times, [meal]: e.target.value } })
                    }
                    className="h-11 w-36 rounded-2xl border border-line bg-surface px-2 text-[15px] font-bold text-ink outline-none focus:border-primary"
                  />
                </label>
              ))}
            </div>
          )}
          {s.enabled && (
            <p className="mt-2 text-[12px] font-semibold text-muted">
              Reminders arrive while Crumb is open or recently used on this device.
            </p>
          )}
        </>
      )}
    </Card>
  );
}
