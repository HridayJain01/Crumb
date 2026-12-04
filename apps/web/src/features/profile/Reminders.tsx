import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Capacitor } from '@capacitor/core';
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
  nativeReminders,
  notificationsSupported,
  notify,
  REMINDER_TEXT,
  requestNotificationPermission,
  saveReminders,
  syncNativeReminders,
  type ReminderMeal,
} from '../../lib/reminders';

/** Settings changed on this device: the runner re-plans Android's schedule. */
const CHANGED = 'crumb:reminders-changed';
const APK_URL = 'https://github.com/HridayJain01/Crumb/releases/latest/download/crumb.apk';

/** Mounted once behind sign-in: checks every minute and when the app comes back to the front. */
export function ReminderRunner({ uid, timezone }: { uid: string; timezone: string }) {
  const [date, setDate] = useState(() => todayKey(timezone));
  const entries = useLiveQuery<FoodEntryWithId>(queries.entriesOn(uid, date), `rem:${uid}:${date}`);
  const navigate = useNavigate();
  const native = nativeReminders();

  // Android app: tapping a reminder opens the Log screen.
  useEffect(() => {
    if (!native) return;
    let remove = () => {};
    void import('@capacitor/local-notifications').then(({ LocalNotifications }) =>
      LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
        navigate(String(a.notification.extra?.url ?? '/log'));
      }).then((h) => (remove = () => void h.remove())),
    );
    return () => remove();
  }, [native, navigate]);

  // Android app: Android delivers the reminders; re-plan whenever today's meals or settings change.
  useEffect(() => {
    if (!native || entries.loading) return;
    const logged = new Set(entries.data.map((e) => e.mealType));
    const sync = () =>
      void syncNativeReminders(loadReminders(), logged).catch((e) =>
        console.warn('Scheduling reminders failed', e),
      );
    sync();
    window.addEventListener(CHANGED, sync);
    return () => window.removeEventListener(CHANGED, sync);
  }, [native, entries.loading, entries.data]);

  useEffect(() => {
    if (native || entries.loading) return;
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
      void notify(`${MEAL_LABEL[meal]} reminder`, REMINDER_TEXT[meal], '/log?mode=text');
    };
    check();
    const id = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, [native, entries.loading, entries.data, date, timezone]);

  return null;
}

export function RemindersCard() {
  const toast = useToast();
  const [s, setS] = useState(loadReminders);
  const native = nativeReminders();
  const supported = notificationsSupported();
  // An Android app build from before reminders: the plugin isn't there yet.
  const oldAndroidApp = Capacitor.getPlatform() === 'android' && !native;
  const blocked =
    supported &&
    !native &&
    typeof Notification !== 'undefined' &&
    Notification.permission === 'denied';

  const update = (next: typeof s) => {
    setS(next);
    saveReminders(next);
    window.dispatchEvent(new Event(CHANGED));
  };

  async function toggle() {
    if (s.enabled) return update({ ...s, enabled: false });
    if (!(await requestNotificationPermission())) {
      toast({
        message: native
          ? 'Notifications are off for Crumb. Allow them in Android settings.'
          : 'Notifications are blocked. Allow them in your browser settings.',
        tone: 'warning',
      });
      return;
    }
    update({ ...s, enabled: true });
    if (native) toast({ message: 'Reminders are on, even when Crumb is closed.' });
    else await notify('Reminders are on', 'Crumb will nudge you if a meal isn’t logged yet.', '/');
  }

  return (
    <Card>
      <CardHeader
        title="Meal reminders"
        subtitle="A gentle nudge only if that meal isn’t logged yet"
        icon={<Bell className="size-5" />}
      />
      {oldAndroidApp ? (
        <p className="text-[14px] font-semibold text-muted">
          Reminders need the latest Crumb app.{' '}
          <a href={APK_URL} className="font-extrabold text-primary-ink underline">
            Update the app
          </a>
        </p>
      ) : !supported ? (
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
              {native
                ? 'Android delivers these even when Crumb is closed, and skips meals you’ve logged.'
                : 'Reminders arrive while Crumb is open or recently used on this device.'}
            </p>
          )}
        </>
      )}
    </Card>
  );
}
