import { useState } from 'react';
import { Scale } from 'lucide-react';
import { shortDateLabel, weightTrend, type Profile, type WeightCheckIn } from '@crumb/core';
import { queries, useLiveQuery } from '../../data/hooks';
import { deleteWeight, saveWeight } from '../../data/mutations';
import { saveProfile } from '../../data/user';
import { Card, CardHeader } from '../../components/ui/Card';
import { Field } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';

const LB = 2.2046;

/** Weekly weigh-in: one number, the change over ~4 weeks, and the profile weight follows. */
export function WeightCard({
  uid,
  profile,
  today,
}: {
  uid: string;
  profile: Profile;
  today: string;
}) {
  const toast = useToast();
  const imperial = profile.units === 'imperial';
  const unit = imperial ? 'lb' : 'kg';
  const show = (kg: number) => (imperial ? Math.round(kg * LB) : Math.round(kg * 10) / 10);
  const { data } = useLiveQuery<WeightCheckIn>(queries.weights(uid), `weights:${uid}`);
  const trend = weightTrend(data);
  const [value, setValue] = useState('');
  const kg = Number(value) / (imperial ? LB : 1);
  const valid = value !== '' && kg >= 30 && kg <= 300;
  const doneToday = trend?.latest.date === today;

  function save() {
    if (!valid) return;
    const rounded = Math.round(kg * 10) / 10;
    const previous = data.find((c) => c.date === today);
    saveWeight(uid, today, rounded);
    void saveProfile(uid, { ...profile, weightKg: rounded }, false);
    setValue('');
    toast({
      message: 'Weight saved · targets updated',
      action: {
        label: 'Undo',
        onClick: () => {
          if (previous) saveWeight(uid, today, previous.kg);
          else deleteWeight(uid, today);
          void saveProfile(uid, profile, false);
        },
      },
    });
  }

  const change = trend?.changeKg;
  return (
    <Card>
      <CardHeader
        title="Weight"
        icon={<Scale className="size-5" />}
        subtitle="Once a week, same time of day, is plenty"
      />
      {trend && (
        <p className="mb-3 text-[15px] font-bold">
          <span className="text-[22px] font-black tabular">
            {show(trend.latest.kg)} {unit}
          </span>{' '}
          <span className="text-muted">
            {shortDateLabel(trend.latest.date)}
            {change != null && trend.sinceDate && (
              <>
                {' · '}
                {change === 0
                  ? 'steady'
                  : `${change < 0 ? 'down' : 'up'} ${show(Math.abs(change))} ${unit}`}{' '}
                since {shortDateLabel(trend.sinceDate)}
              </>
            )}
          </span>
        </p>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field
          className="flex-1"
          label={doneToday ? 'Update today’s weight' : 'Today’s weight'}
          inputMode="decimal"
          type="number"
          step="0.1"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          suffix={unit}
          placeholder={String(show(trend?.latest.kg ?? profile.weightKg))}
        />
        <Button type="submit" disabled={!valid}>
          Save
        </Button>
      </form>
    </Card>
  );
}
