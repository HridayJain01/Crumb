import { useMemo, useSyncExternalStore } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Camera, ChevronLeft, ChevronRight, Flame, Keyboard } from 'lucide-react';
import {
  addDays,
  DISCLAIMER,
  generateRecommendations,
  loggingStreak,
  mean,
  templateInsight,
  type InsightContext,
} from '@crumb/core';
import { useProfile, useUser } from '../../data/user';
import { useDay, useDays } from '../../data/day';
import { useMemory } from '../../data/memory';
import { SectionTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/States';
import { Pill } from '../../components/ui/Badge';
import {
  dayTitle,
  earliestBackfillDay,
  greeting,
  hourNow,
  parseDateParam,
  todayKey,
} from '../../lib/time';
import { NutritionCard } from './NutritionCard';
import { ActivityCard } from './ActivityCard';
import { EnergyCard } from './EnergyCard';
import { NextStepCard } from './NextStepCard';
import { MealTimeline } from './MealTimeline';
import { WaterCard } from './WaterCard';
import { useHealthConnectAutoSync } from '../profile/HealthConnect';
import { useInsight } from './useInsight';

/** Last 7 days as tappable pills; a dot marks days with something logged. */
function WeekStrip({
  today,
  selected,
  onSelect,
  logged,
}: {
  today: string;
  selected: string;
  onSelect: (d: string) => void;
  logged: Set<string>;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <div className="mb-5 grid grid-cols-7 gap-1.5 xl:max-w-xl" role="group" aria-label="Pick a day">
      {days.map((d) => {
        const at = new Date(`${d}T00:00:00Z`);
        const active = d === selected;
        return (
          <button
            key={d}
            type="button"
            onClick={() => onSelect(d)}
            aria-pressed={active}
            aria-label={at.toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              timeZone: 'UTC',
            })}
            className={`flex flex-col items-center gap-1 rounded-control py-2 transition duration-200 ease-[var(--ease-spring)] active:scale-95 ${
              active
                ? 'bg-ink-gradient text-on-ink shadow-float'
                : 'glass border border-edge/70 text-ink shadow-card hover:-translate-y-px'
            }`}
          >
            <span className={`text-[11px] font-medium ${active ? 'opacity-80' : 'text-muted'}`}>
              {at.toLocaleDateString('en-IN', { weekday: 'narrow', timeZone: 'UTC' })}
            </span>
            <span className="text-[16px] font-semibold leading-none tabular">
              {at.getUTCDate()}
            </span>
            <span
              className={`size-1.5 rounded-full ${
                logged.has(d) ? (active ? 'bg-on-ink' : 'bg-primary') : 'bg-transparent'
              }`}
              aria-hidden
            />
          </button>
        );
      })}
    </div>
  );
}

export function HomeScreen() {
  const wide = useWide();
  const { uid, profile, targets } = useProfile();
  const { sampleData } = useUser();
  useHealthConnectAutoSync(uid, profile);
  const navigate = useNavigate();
  const today = todayKey(profile.timezone);
  // The day being viewed lives in the URL (?date=), so logging a past meal returns here.
  const [params, setParams] = useSearchParams();
  // Any past day can be viewed; meals can be added up to MAX_BACKFILL_DAYS back.
  const date = parseDateParam(params.get('date'), today, '1900-01-01');
  const canLog = date >= earliestBackfillDay(today);
  const setDate = (next: string) =>
    setParams(next >= today ? {} : { date: next }, { replace: true });
  const isToday = date === today;
  const logPath = (mode?: 'photo' | 'text') => {
    const q = new URLSearchParams();
    if (mode) q.set('mode', mode);
    if (!isToday) q.set('date', date);
    const s = q.toString();
    return s ? `/log?${s}` : '/log';
  };
  const hour = isToday ? hourNow(profile.timezone) : 21;

  const day = useDay(uid, date, profile);
  const recent = useDays(uid, addDays(today, -13), addDays(today, -1));
  const memory = useMemory(uid);

  const streak = useMemo(
    () => loggingStreak([...recent.data, day.summary], today),
    [recent.data, day.summary, today],
  );

  const recContext = useMemo(() => {
    const logged = recent.data.filter((d) => d.mealsLogged > 0);
    const week = logged.filter((d) => d.date >= addDays(today, -7));
    const strengthDay = [...recent.data].reverse().find((d) => d.strengthSessions > 0);
    return {
      hour,
      goal: profile.goal,
      diet: profile.diet,
      allergies: profile.allergies,
      targets,
      today: {
        kcal: day.summary.intake.kcal,
        proteinG: day.summary.intake.proteinG,
        steps: day.summary.steps,
        mealsLogged: day.summary.mealsLogged,
        strengthSessions: day.summary.strengthSessions,
      },
      recent: {
        daysLogged: logged.length,
        avgSteps: mean(week.filter((d) => d.steps > 0).map((d) => d.steps)),
        daysSinceStrength: strengthDay
          ? Math.round((Date.parse(today) - Date.parse(strengthDay.date)) / 86_400_000)
          : undefined,
        lastDaysKcal: recent.data
          .filter((d) => d.date >= addDays(today, -3))
          .map((d) => d.intake.kcal),
      },
    };
  }, [hour, profile, targets, day.summary, recent.data, today]);

  const recommendations = useMemo(() => generateRecommendations(recContext), [recContext]);
  const fallback = useMemo(
    () => ({ ...templateInsight(recContext, recommendations[0]), source: 'template' as const }),
    [recContext, recommendations],
  );

  const insightContext = useMemo<InsightContext>(
    () => ({
      goal: profile.goal,
      diet: profile.diet,
      localHour: hour,
      today: {
        // Rounded so the wording never implies false precision (PRD §5.2).
        kcal: Math.round(day.summary.intake.kcal / 50) * 50,
        kcalTarget: targets.kcal,
        proteinG: Math.round(day.summary.intake.proteinG / 5) * 5,
        proteinTarget: targets.proteinG,
        steps: day.summary.steps,
        mealsLogged: day.summary.mealsLogged,
        balanceLabel: day.summary.balance.label,
      },
      recent: { daysLogged: recContext.recent.daysLogged, avgSteps: recContext.recent.avgSteps },
      commonFoods: memory.list.slice(0, 8).map((m) => m.label.slice(0, 40)),
      chosenAction: {
        kind: recommendations[0]?.kind ?? 'on_track',
        text: recommendations[0]
          ? recommendations[0].text.slice(0, 200)
          : 'Keep logging as you go.',
      },
    }),
    [profile, hour, day.summary, targets, recContext.recent, memory.list, recommendations],
  );
  const insight = useInsight(uid, date, insightContext, fallback);

  const name = profile.name ? `, ${profile.name}` : '';
  const empty = !day.loading && day.entries.length === 0;
  const activity = (
    <ActivityCard
      uid={uid}
      date={date}
      profile={profile}
      summary={day.summary}
      activities={day.activities}
    />
  );
  const meals = (
    <section>
      <SectionTitle
        action={
          canLog && (
            <Link to={logPath()} className="text-[13px] font-semibold text-primary-ink">
              + Add meal
            </Link>
          )
        }
      >
        Meals
      </SectionTitle>
      {empty ? (
        <div className="glass rounded-card border border-edge/70 shadow-card">
          <EmptyState
            title={isToday ? 'Nothing logged yet' : 'Nothing logged this day'}
            body={
              isToday
                ? 'Snap a photo or type one sentence — it takes seconds.'
                : canLog
                  ? 'Forgot to log? Add what you ate that day.'
                  : undefined
            }
            action={
              canLog && (
                <div className="flex gap-2">
                  <Button
                    icon={<Camera className="size-5" />}
                    onClick={() => navigate(logPath('photo'))}
                  >
                    Snap a meal
                  </Button>
                  <Button
                    variant="soft"
                    icon={<Keyboard className="size-5" />}
                    onClick={() => navigate(logPath('text'))}
                  >
                    Type it
                  </Button>
                </div>
              )
            }
          />
        </div>
      ) : (
        <MealTimeline uid={uid} entries={day.entries} diet={profile.diet} />
      )}
    </section>
  );

  return (
    <div className="pb-4">
      <header className="mb-5 flex items-start justify-between pt-2">
        <div>
          <p className="text-[14px] font-medium text-muted">
            {isToday ? `${greeting(hour)}${name}` : 'Looking back'}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => setDate(addDays(date, -1))}
              className="-ml-2 flex size-9 items-center justify-center rounded-full hover:bg-surface-2"
            >
              <ChevronLeft className="size-5" />
            </button>
            <h1 className="text-gradient text-[28px] font-bold tracking-[-0.02em]">
              {dayTitle(date, today)}
            </h1>
            {!isToday && (
              <button
                type="button"
                aria-label="Next day"
                onClick={() => setDate(addDays(date, 1))}
                className="flex size-9 items-center justify-center rounded-full hover:bg-surface-2"
              >
                <ChevronRight className="size-5" />
              </button>
            )}
          </div>
        </div>
        {sampleData && (
          <Pill className="mt-2" title="Generated for a demo, not real health data">
            Sample history
          </Pill>
        )}
        {!sampleData && streak > 1 && (
          <Pill tone="primary" className="mt-2">
            <Flame className="size-3.5" aria-hidden /> {streak}-day streak
          </Pill>
        )}
      </header>

      <WeekStrip
        today={today}
        selected={date}
        onSelect={setDate}
        logged={
          new Set([...recent.data, day.summary].filter((d) => d.mealsLogged > 0).map((d) => d.date))
        }
      />

      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start xl:gap-6">
        <div className="stagger space-y-4">
          <NutritionCard summary={day.summary} targets={targets} isToday={isToday} />
          {/* Phones: steps and workouts sit right under calories, where a glance lands. */}
          {!wide && activity}
          {isToday && (
            <NextStepCard
              uid={uid}
              date={date}
              timezone={profile.timezone}
              insight={insight.insight}
              loading={insight.loading}
              recommendations={recommendations}
              memory={memory.map}
            />
          )}
          {meals}
        </div>
        <div className="stagger mt-4 space-y-4 xl:mt-0">
          {wide && activity}
          <WaterCard uid={uid} date={date} />
          <EnergyCard summary={day.summary} inProgress={isToday && hour < 20} />
        </div>
      </div>
      <p className="px-2 pt-4 text-center text-[11px] font-normal text-muted">{DISCLAIMER}</p>
    </div>
  );
}

/** The desktop layout (xl) moves activity to the side column. */
const WIDE = '(min-width: 1280px)';
function useWide(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = matchMedia(WIDE);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    },
    () => matchMedia(WIDE).matches,
  );
}
