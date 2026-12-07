import { Minus, Plus } from 'lucide-react';
import { refs, useLiveDoc } from '../../data/hooks';
import { addWater } from '../../data/mutations';
import { IconButton } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useToast } from '../../components/ui/Toast';

/** One tap per glass. A count, not a target: needs vary too much for one honest number. */
export function WaterCard({ uid, date }: { uid: string; date: string }) {
  const { data, error } = useLiveDoc<{ glasses?: number }>(refs.water(uid, date), {});
  const toast = useToast();
  const glasses = data.glasses ?? 0;
  const tap = (delta: 1 | -1) =>
    addWater(uid, date, delta).catch(() =>
      toast({
        message: 'Couldn’t save your water. Check your connection and try again.',
        tone: 'warning',
      }),
    );
  return (
    <Card className="flex items-center gap-3">
      <span className="text-[26px]" aria-hidden>
        💧
      </span>
      <div className="flex-1">
        <p className="text-[16px] font-semibold" aria-live="polite">
          {glasses} {glasses === 1 ? 'glass' : 'glasses'} of water
        </p>
        {error && <p className="text-[12px] text-muted">Couldn’t load today’s count.</p>}
      </div>
      <IconButton
        label="Remove a glass"
        disabled={glasses === 0}
        className="disabled:opacity-40"
        onClick={() => tap(-1)}
      >
        <Minus className="size-5" />
      </IconButton>
      <IconButton label="Add a glass" className="bg-teal-soft text-teal" onClick={() => tap(1)}>
        <Plus className="size-5" />
      </IconButton>
    </Card>
  );
}
