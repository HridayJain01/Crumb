import { Capacitor } from '@capacitor/core';
import {
  bmrMifflin,
  estimateActivity,
  toDateKey,
  type HealthConnectImport,
  type HealthSyncResponse,
  type Profile,
  type WorkoutType,
} from '@crumb/core';
import { api } from './api';

/*
 * Android Health Connect, read inside the Crumb Android app (Capacitor). Daily totals come from
 * Health Connect's own aggregation, which de-duplicates overlapping sources (phone + watch).
 * Web and iPhone users never load the plugin.
 */

export const isAndroidApp = Capacitor.getPlatform() === 'android';

const READ = ['steps', 'distance', 'calories', 'workouts'] as const;

/** The plugin, with a time limit on every native call so a stuck call can't spin forever. */
async function plugin() {
  const { Health } = await import('@capgo/capacitor-health');
  return new Proxy(Health, {
    get(target, name) {
      // Capacitor plugins answer every property, `then` included, so returning one from an async
      // function makes `await` call native "then" and hang. Hide it so the plugin isn't a thenable.
      if (name === 'then') return undefined;
      const fn = (target as unknown as Record<string, unknown>)[name as string];
      if (typeof fn !== 'function') return fn;
      // The permission sheet waits on the user; everything else should answer in seconds.
      const ms = name === 'requestAuthorization' ? 120_000 : 20_000;
      return (...args: unknown[]) =>
        new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            const msg = `Health Connect didn't answer (${String(name)})`;
            report(msg);
            reject(new Error(msg));
          }, ms);
          Promise.resolve(fn.apply(target, args)).then(
            (v) => (clearTimeout(timer), resolve(v)),
            (e) => (clearTimeout(timer), reject(e)),
          );
        });
    },
  });
}

const TYPE: Partial<Record<string, WorkoutType>> = {
  walking: 'walk',
  hiking: 'walk',
  running: 'run',
  runningTreadmill: 'run',
  cycling: 'cycling',
  bikingStationary: 'cycling',
  handCycling: 'cycling',
  strengthTraining: 'strength',
  traditionalStrengthTraining: 'strength',
  functionalStrengthTraining: 'strength',
  weightlifting: 'strength',
  calisthenics: 'strength',
  yoga: 'yoga',
  pilates: 'yoga',
  stretching: 'yoga',
  highIntensityIntervalTraining: 'hiit',
  bootCamp: 'hiit',
  swimming: 'swimming',
  swimmingPool: 'swimming',
  swimmingOpenWater: 'swimming',
  dance: 'dance',
  dancing: 'dance',
  cardioDance: 'dance',
  socialDance: 'dance',
  badminton: 'sports',
  basketball: 'sports',
  cricket: 'sports',
  soccer: 'sports',
  tennis: 'sports',
  tableTennis: 'sports',
  squash: 'sports',
  volleyball: 'sports',
  pickleball: 'sports',
};

const LABEL: Record<WorkoutType, string> = {
  walk: 'Walk',
  run: 'Run',
  cycling: 'Cycling',
  strength: 'Strength training',
  yoga: 'Yoga',
  hiit: 'HIIT',
  swimming: 'Swim',
  dance: 'Dance',
  sports: 'Sports',
  other: 'Workout',
};

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 160);

/** Sends what the phone saw to the server log (no health values), to debug syncs remotely. */
function report(detail: string) {
  void api
    .clientLog({ scope: 'health_connect', detail: detail.slice(0, 900) })
    .catch(() => undefined);
}

/** Asks for read access; true when steps can be read. Throws if Health Connect is missing. */
export async function connectHealthConnect(): Promise<boolean> {
  try {
    const Health = await plugin();
    const { available, reason } = await Health.isAvailable();
    if (!available) throw new Error(reason ?? 'Health Connect is not available on this phone.');
    const status = await Health.requestAuthorization({ read: [...READ] });
    report(
      `authorize: granted=[${status.readAuthorized.join(',')}] denied=[${status.readDenied.join(',')}]`,
    );
    return status.readAuthorized.includes('steps');
  } catch (e) {
    report(`authorize failed: ${errText(e)}`);
    throw e;
  }
}

export async function healthConnectAuthorized(): Promise<boolean> {
  try {
    const Health = await plugin();
    const status = await Health.checkAuthorization({ read: [...READ] });
    return status.readAuthorized.includes('steps');
  } catch (e) {
    report(`check failed: ${errText(e)}`);
    return false;
  }
}

/** Reads the last `days` days (including today) and imports them into the journal. */
export async function syncHealthConnect(
  profile: Profile,
  days = 14,
): Promise<HealthSyncResponse & { summary: string }> {
  const notes: string[] = [];
  const Health = await plugin();
  const end = new Date();
  const start = new Date(end);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  const range = {
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    bucket: 'day' as const,
  };
  const zone = profile.timezone;
  const key = (iso: string) => toDateKey(new Date(iso), zone);

  const sum = async (dataType: 'steps' | 'distance' | 'calories') => {
    const out = new Map<string, number>();
    try {
      const { samples } = await Health.queryAggregated({ ...range, dataType, aggregation: 'sum' });
      for (const s of samples)
        out.set(key(s.startDate), (out.get(key(s.startDate)) ?? 0) + s.value);
      notes.push(`${dataType}: ${[...out.values()].filter((v) => v > 0).length} days`);
    } catch (e) {
      // A type the user didn't grant contributes nothing; the others still import.
      notes.push(`${dataType}: failed (${errText(e)})`);
    }
    return out;
  };
  const [steps, meters, active] = await Promise.all([
    sum('steps'),
    sum('distance'),
    sum('calories'),
  ]);

  const body: HealthConnectImport = {
    days: [...new Set([...steps.keys(), ...meters.keys(), ...active.keys()])].map((date) => ({
      date,
      steps: Math.min(150000, Math.round(steps.get(date) ?? 0)),
      activeKcal: active.has(date) ? Math.min(5000, Math.round(active.get(date)!)) : undefined,
      distanceKm: meters.has(date) ? Math.min(300, meters.get(date)! / 1000) : undefined,
    })),
    workouts: [],
  };

  try {
    const restingPerMin = bmrMifflin(profile) / 1440;
    const { workouts } = await Health.queryWorkouts({
      startDate: range.startDate,
      endDate: range.endDate,
      limit: 100,
    });
    notes.push(`workouts: ${workouts.length}`);
    for (const w of workouts) {
      const type = TYPE[w.workoutType] ?? 'other';
      const durationMin = Math.min(1440, w.duration / 60);
      if (durationMin < 1) continue;
      const distanceKm = w.totalDistance ? Math.min(300, w.totalDistance / 1000) : undefined;
      // Devices report gross energy; the journal stores net kcal above resting.
      const measured = Boolean(w.totalEnergyBurned);
      const kcal = measured
        ? Math.max(0, w.totalEnergyBurned! - restingPerMin * durationMin)
        : estimateActivity({ type, intensity: 'moderate', durationMin, distanceKm }, profile).kcal;
      body.workouts.push({
        id: w.platformId ?? `${w.startDate}-${w.workoutType}`,
        date: key(w.startDate),
        startedAt: new Date(w.startDate).toISOString(),
        type,
        label: `${LABEL[type]}${w.sourceName ? ` · ${w.sourceName}`.slice(0, 40) : ''}`,
        durationMin,
        distanceKm,
        kcal: Math.min(5000, kcal),
        measured,
      });
    }
  } catch (e) {
    // Workouts are optional; daily totals still import.
    notes.push(`workouts: failed (${errText(e)})`);
  }

  const summary = notes.join(' · ');
  report(`sync: ${summary}`);
  return { ...(await api.healthConnectImport(body)), summary };
}
