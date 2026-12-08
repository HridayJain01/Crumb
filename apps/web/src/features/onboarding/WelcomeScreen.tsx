import { useEffect, useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { Camera, Compass, Sparkles } from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { Button } from '../../components/ui/Button';
import { Mascot } from '../../components/ui/Mascot';
import { useToast } from '../../components/ui/Toast';
import { auth, usingEmulators } from '../../lib/firebase';
import { prefetchSignedIn } from '../../app/lazy';
import { ProgressRing } from '../../components/ui/Progress';
import { DISCLAIMER } from '@crumb/core';

const POINTS = [
  {
    icon: Camera,
    title: 'Snap, say or type it',
    body: 'A photo or one sentence is enough. No food searching.',
  },
  {
    icon: Sparkles,
    title: 'We do the structuring',
    body: 'Calories, protein, carbs and fat — as honest estimates.',
  },
  {
    icon: Compass,
    title: 'One useful next step',
    body: 'Simple, goal-aware suggestions. No guilt.',
  },
];

export function WelcomeScreen() {
  const { signInWithGoogle, continueAsGuest } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState<'google' | 'guest' | 'sample' | null>(null);

  // The screens behind sign-in download once this screen is up (or as soon as a sign-in
  // button is touched), so they never slow the first paint and are ready after sign-in.
  useEffect(() => {
    const timer = window.setTimeout(prefetchSignedIn, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  async function run(kind: 'google' | 'guest' | 'sample') {
    setBusy(kind);
    try {
      if (kind === 'google') await signInWithGoogle();
      else if (kind === 'sample') {
        // Local emulators only: the account created by `pnpm seed:demo`.
        await signInWithEmailAndPassword(auth, 'sample@crumb.test', 'crumb-sample');
      } else await continueAsGuest();
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      if (kind === 'sample') {
        toast({ message: 'Run “pnpm seed:demo” first to create it.', tone: 'warning' });
      } else if (!code.includes('popup-closed') && !code.includes('cancelled-popup')) {
        toast({ message: 'Couldn’t sign in. Please try again.', tone: 'warning' });
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto grid min-h-dvh max-w-[1180px] items-center gap-10 px-6 pt-[max(env(safe-area-inset-top),1.5rem)] pb-8 lg:grid-cols-[minmax(0,1fr)_480px] lg:gap-16 lg:px-10">
      <div className="stagger flex flex-col">
        <div className="flex items-center gap-2.5">
          <Mascot size={36} className="animate-float" />
          <span className="text-gradient text-[20px] font-bold tracking-[-0.02em]">Crumb</span>
        </div>
        <h1 className="mt-10 max-w-[13ch] text-[38px] font-bold leading-[1.05] tracking-[-0.03em] lg:mt-16 lg:text-[56px]">
          Snap your plate. <span className="text-gradient">Know your day.</span>
        </h1>
        <p className="mt-5 max-w-[34rem] text-[18px] leading-relaxed text-muted">
          Show us what you eat with a photo, your voice or one sentence. Crumb turns it into
          calories, protein and a gentle next step — honest estimates, no food searching.
        </p>
        <ul className="mt-7 space-y-3 text-[16px]">
          {POINTS.map((p) => (
            <li key={p.title} className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-ink-gradient text-on-ink shadow-float">
                <p.icon className="size-4" aria-hidden />
              </span>
              <span>
                <span className="font-semibold">{p.title}.</span>{' '}
                <span className="text-muted">{p.body}</span>
              </span>
            </li>
          ))}
        </ul>
        <div
          className="mt-9 flex flex-col gap-3 sm:flex-row"
          onPointerDown={prefetchSignedIn}
          onFocusCapture={prefetchSignedIn}
        >
          <Button
            size="lg"
            loading={busy === 'google'}
            disabled={busy !== null}
            onClick={() => run('google')}
          >
            Continue with Google
          </Button>
          <Button
            size="lg"
            variant="secondary"
            loading={busy === 'guest'}
            disabled={busy !== null}
            onClick={() => run('guest')}
          >
            Try it first — no account
          </Button>
        </div>
        {usingEmulators && (
          <Button
            size="sm"
            variant="ghost"
            block
            loading={busy === 'sample'}
            disabled={busy !== null}
            onClick={() => run('sample')}
          >
            Sample account (local emulators only)
          </Button>
        )}
        <p className="mt-6 text-[13px] text-muted">{DISCLAIMER}</p>
      </div>
      <DayPreview />
    </div>
  );
}

/** A sample day drawn with the app's own pieces, so the first screen shows the product. */
function DayPreview() {
  const macros = [
    {
      label: 'Protein',
      g: 58,
      of: 110,
      tile: 'bg-protein-soft',
      ink: 'text-protein',
      bar: 'bg-protein',
    },
    { label: 'Carbs', g: 152, of: 250, tile: 'bg-carbs-soft', ink: 'text-carbs', bar: 'bg-carbs' },
    { label: 'Fat', g: 41, of: 65, tile: 'bg-fat-soft', ink: 'text-fat', bar: 'bg-fat' },
  ];
  return (
    <figure
      data-ui
      className="glass rounded-[28px] border border-edge/70 p-6 shadow-lift animate-pop [animation-delay:250ms] lg:p-7"
    >
      <figcaption className="flex items-baseline justify-between">
        <span className="text-[20px] font-semibold tracking-[-0.01em]">Today</span>
        <span className="text-[13px] text-muted">Sample day</span>
      </figcaption>
      <div className="mt-5 flex items-center gap-6">
        <ProgressRing
          value={1240}
          target={2000}
          size={136}
          stroke={10}
          color="var(--color-primary)"
          label="About 1,240 of 2,000 kilocalories"
        >
          <span className="text-[30px] font-semibold leading-none tracking-[-0.02em] tabular">
            1,240
          </span>
          <span className="mt-1 text-[12px] text-muted tabular">of ~2,000 kcal</span>
        </ProgressRing>
        <p className="text-[15px] leading-snug text-muted">
          About <span className="font-semibold text-ink">760 kcal</span> of room left, and protein
          is <span className="font-semibold text-ink">~52 g</span> short.
        </p>
      </div>
      <ul className="stagger mt-5 grid grid-cols-3 gap-2.5">
        {macros.map((m) => (
          <li key={m.label} className={`rounded-control px-3 pb-3 pt-2.5 ${m.tile}`}>
            <p className={`text-[13px] font-medium ${m.ink}`}>{m.label}</p>
            <p className="mt-1 text-[20px] font-semibold tabular">
              {m.g}
              <span className="text-[13px] font-medium text-muted"> g</span>
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface/80">
              <div
                className={`h-full origin-left rounded-full ${m.bar}`}
                style={{
                  width: `${(m.g / m.of) * 100}%`,
                  animation: 'bar-grow 1.2s var(--ease-out-expo) 500ms both',
                }}
              />
            </div>
          </li>
        ))}
      </ul>
      <ul className="stagger mt-5 divide-y divide-line">
        {[
          ['8:40 am', 'Breakfast', 'Poha + Chai', '~380 kcal'],
          ['1:15 pm', 'Lunch', 'Rotis + Dal + Paneer sabzi', '~690 kcal'],
          ['5:30 pm', 'Snack', 'Banana + Peanuts', '~170 kcal'],
        ].map(([time, meal, what, kcal]) => (
          <li key={time} className="flex items-baseline justify-between gap-4 py-3">
            <span className="min-w-0">
              <span className="block text-[13px] text-muted">
                {time} · {meal}
              </span>
              <span className="block truncate text-[15px] font-medium">{what}</span>
            </span>
            <span className="shrink-0 text-[15px] font-medium tabular">{kcal}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 rounded-control bg-surface-2 p-4">
        <p className="text-[13px] text-muted">Next step</p>
        <p className="mt-0.5 text-[15px] font-medium">Add curd or a handful of chana to dinner.</p>
      </div>
    </figure>
  );
}
