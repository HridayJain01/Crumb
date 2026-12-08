import { useMemo, useState } from 'react';
import { ExternalLink, MapPin, Navigation, TriangleAlert } from 'lucide-react';
import {
  formatRange,
  walkPlan,
  WALK_DISCLAIMER,
  type Pace,
  type Profile,
  type RouteOption,
} from '@crumb/core';
import { Sheet } from '../../components/ui/Sheet';
import { Button } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Field';
import { Stepper } from '../../components/ui/Stepper';
import { Pill } from '../../components/ui/Badge';
import { api, ApiError } from '../../lib/api';
import { RouteMap } from './RouteMap';

function getPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => reject(e),
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 120_000 },
    );
  });
}

function RouteCard({ route }: { route: RouteOption }) {
  return (
    <div className="rounded-card bg-surface p-3">
      <RouteMap route={route} />
      <div className="mt-3 flex items-start justify-between gap-2">
        <div>
          <p className="text-[16px] font-semibold">{route.label}</p>
          <p className="text-[14px] font-medium text-muted tabular">
            ~{route.distanceKm} km · ~{route.durationMin} min · ~
            {formatRange(route.kcal.low, route.kcal.high)} extra kcal
          </p>
        </div>
        <Pill tone={route.measured ? 'teal' : 'neutral'}>
          {route.measured ? 'On real streets' : 'Estimated'}
        </Pill>
      </div>
      {route.warnings.map((w) => (
        <p key={w} className="mt-2 flex items-start gap-1.5 text-[12px] font-medium text-warning">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {w}
        </p>
      ))}
      <a
        href={route.mapsUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-teal font-medium text-on-ink transition active:scale-[0.98]"
      >
        <Navigation className="size-5" aria-hidden /> Open in Google Maps
        <ExternalLink className="size-4 opacity-80" aria-hidden />
      </a>
    </div>
  );
}

/** "I want to burn ~250 kcal" or "I have 30 minutes" → walking loops near you (PRD §27–28). */
export function WalkPlanner({
  open,
  onClose,
  profile,
  initialMinutes = 30,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile;
  initialMinutes?: number;
}) {
  const [mode, setMode] = useState<'time' | 'kcal'>('time');
  const [minutes, setMinutes] = useState(initialMinutes);
  const [kcal, setKcal] = useState(150);
  const [pace, setPace] = useState<Pace>('normal');
  const [routes, setRoutes] = useState<RouteOption[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plan = useMemo(
    () =>
      walkPlan(
        mode === 'time'
          ? { targetMin: minutes, weightKg: profile.weightKg, pace }
          : { targetKcal: kcal, weightKg: profile.weightKg, pace },
      ),
    [mode, minutes, kcal, pace, profile.weightKg],
  );

  async function find() {
    setBusy(true);
    setError(null);
    setRoutes(null);
    try {
      const origin = await getPosition();
      const res = await api.walkRoutes({
        origin,
        weightKg: profile.weightKg,
        pace,
        ...(mode === 'time' ? { targetMin: minutes } : { targetKcal: kcal }),
      });
      setRoutes(res.options);
    } catch (err) {
      if (err instanceof ApiError)
        setError(err.code === 'network' ? 'Route planning needs a connection.' : err.message);
      else if ((err as GeolocationPositionError).code === 1)
        setError(
          'Location permission was denied. You can still walk the suggested time from anywhere.',
        );
      else setError('Couldn’t get your location. Try again outdoors or with location turned on.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Plan a walk"
      description="Loops that start and end where you are."
    >
      <div className="space-y-4">
        <Segmented
          label="Plan by"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setRoutes(null);
          }}
          options={[
            { value: 'time', label: 'I have time' },
            { value: 'kcal', label: 'Burn calories' },
          ]}
        />
        <div className="flex items-center justify-between">
          <span className="text-[15px] font-semibold">
            {mode === 'time' ? 'Minutes' : 'Extra kcal'}
          </span>
          {mode === 'time' ? (
            <Stepper
              label="minutes"
              value={minutes}
              step={5}
              min={10}
              max={120}
              onChange={setMinutes}
              format={(v) => `${v} min`}
            />
          ) : (
            <Stepper
              label="kilocalories"
              value={kcal}
              step={25}
              min={50}
              max={600}
              onChange={setKcal}
              format={(v) => `${v}`}
            />
          )}
        </div>
        <Segmented
          label="Pace"
          value={pace}
          onChange={setPace}
          options={[
            { value: 'easy', label: 'Easy' },
            { value: 'normal', label: 'Normal' },
            { value: 'brisk', label: 'Brisk' },
          ]}
        />
        <div className="rounded-control bg-teal-soft p-3 text-teal">
          <p className="text-[18px] font-bold tabular">
            ~{plan.distanceKm} km · ~{plan.durationMin} min
          </p>
          <p className="text-[13px] font-medium">
            ≈ {formatRange(plan.low, plan.high)} extra kcal for you. Estimated from your weight and
            pace.
          </p>
        </div>
        <Button
          size="lg"
          variant="secondary"
          block
          loading={busy}
          icon={<MapPin className="size-5" />}
          onClick={() => void find()}
        >
          Find routes near me
        </Button>
        <p className="text-center text-[12px] font-normal text-muted">
          Your location is used once to plan the loop and is never stored.
        </p>
        {error && (
          <p className="rounded-control bg-warning-soft p-3 text-[14px] font-medium text-warning">
            {error}
          </p>
        )}
        {routes && (
          <div className="space-y-3">
            {routes.map((r) => (
              <RouteCard key={r.id} route={r} />
            ))}
            <p className="text-[12px] font-normal text-muted">{WALK_DISCLAIMER}</p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
