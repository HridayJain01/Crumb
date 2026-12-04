import { approxKcal, formatRange, type DailySummary, type Targets } from '@crumb/core';
import { Card } from '../../components/ui/Card';
import { RingStack } from '../../components/ui/Progress';
import { Pill } from '../../components/ui/Badge';

function status(
  value: number,
  target: number,
  today: boolean,
): { tone: 'success' | 'warning' | 'neutral'; label: string } {
  if (!value) return { tone: 'neutral', label: today ? 'Nothing yet' : 'Not logged' };
  const r = value / target;
  if (r > 1.15) return { tone: 'warning', label: '▲ A bit over' };
  if (r >= 0.85) return { tone: 'success', label: '✓ Close to target' };
  return { tone: 'neutral', label: today ? 'In progress' : 'Below target' };
}

/** "How am I doing today?" — calorie + macro rings and tiles, always shown as approximate. */
export function NutritionCard({
  summary,
  targets,
  isToday,
}: {
  summary: DailySummary;
  targets: Targets;
  isToday: boolean;
}) {
  const kcal = summary.intake.kcal;
  const s = status(kcal, targets.kcal, isToday);
  const remaining = Math.max(0, targets.kcal - kcal);
  // Full class names so Tailwind keeps each macro's colours.
  const tint = {
    protein: { tile: 'bg-protein-soft', ink: 'text-protein', bar: 'bg-protein' },
    carbs: { tile: 'bg-carbs-soft', ink: 'text-carbs', bar: 'bg-carbs' },
    fat: { tile: 'bg-fat-soft', ink: 'text-fat', bar: 'bg-fat' },
  } as const;
  const macros = [
    { label: 'Protein', value: summary.intake.proteinG, target: targets.proteinG, key: 'protein' },
    { label: 'Carbs', value: summary.intake.carbsG, target: targets.carbsG, key: 'carbs' },
    { label: 'Fat', value: summary.intake.fatG, target: targets.fatG, key: 'fat' },
  ] as const;
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-[18px] font-semibold tracking-[-0.01em]">Calories</h2>
        <Pill tone={s.tone}>{s.label}</Pill>
      </div>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <RingStack
          className="self-center"
          rings={[
            { value: kcal, target: targets.kcal, color: 'var(--color-kcal)' },
            ...macros.map((m) => ({
              value: m.value,
              target: m.target,
              color: `var(--color-${m.key})`,
            })),
          ]}
          label={[
            `About ${Math.round(kcal)} of ${targets.kcal} kilocalories`,
            ...macros.map((m) => `${m.label} ${Math.round(m.value)} of ${Math.round(m.target)} g`),
          ].join(', ')}
        >
          <span className="text-[26px] font-semibold leading-none tracking-[-0.02em] tabular">
            {approxKcal(kcal).replace('~', '')}
          </span>
          <span className="mt-1 text-[11px] text-muted tabular">
            of ~{targets.kcal.toLocaleString('en-IN')}
          </span>
          {/* Coloured like the outer ring so it reads as its legend. */}
          <span className="text-[11px] font-semibold text-kcal">kcal</span>
        </RingStack>
        {/* Each macro is a pale tile with the dark of its own hue as ink. */}
        <ul className="grid flex-1 grid-cols-3 gap-2.5">
          {macros.map((m) => {
            const pct = m.target > 0 ? Math.min(100, (m.value / m.target) * 100) : 0;
            return (
              <li key={m.key} className={`rounded-control px-3 pb-3 pt-2.5 ${tint[m.key].tile}`}>
                <p className={`text-[13px] font-medium ${tint[m.key].ink}`}>{m.label}</p>
                <p className="mt-1 text-[22px] font-semibold leading-tight tabular">
                  {Math.round(m.value)}
                  <span className="text-[14px] font-medium text-muted"> g</span>
                </p>
                <p className="text-[12px] text-muted tabular">of ~{Math.round(m.target)} g</p>
                <div
                  className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface/80"
                  role="progressbar"
                  aria-label={m.label}
                  aria-valuenow={Math.round(m.value)}
                  aria-valuemin={0}
                  aria-valuemax={Math.round(m.target)}
                >
                  <div
                    className={`h-full rounded-full ${tint[m.key].bar}`}
                    style={{
                      width: `${pct}%`,
                      transition: 'width 600ms cubic-bezier(0.2,0.8,0.2,1)',
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      {kcal > 0 && (
        <p className="mt-4 text-[14px] text-muted">
          Range ~{formatRange(summary.intakeRange.kcal.low, summary.intakeRange.kcal.high)} kcal
          {remaining > 0
            ? ` · about ${approxKcal(remaining).replace('~', '')} kcal ${isToday ? 'of room left' : 'below target'}`
            : ''}
        </p>
      )}
    </Card>
  );
}
