import { Minus, Plus } from 'lucide-react';
import { refs, useLiveDoc } from '../../data/hooks';
import { addWater } from '../../data/mutations';
import { IconButton } from '../../components/ui/Button';

/** One tap per glass. A count, not a target: needs vary too much for one honest number. */
export function WaterCard({ uid, date }: { uid: string; date: string }) {
  const { data } = useLiveDoc<{ glasses?: number }>(refs.water(uid, date), {});
  const glasses = data.glasses ?? 0;
  return (
    <div className="flex items-center gap-3 rounded-card bg-surface p-4 shadow-card">
      <span className="text-[26px]" aria-hidden>
        💧
      </span>
      <p className="flex-1 text-[16px] font-extrabold" aria-live="polite">
        {glasses} {glasses === 1 ? 'glass' : 'glasses'} of water
      </p>
      <IconButton
        label="Remove a glass"
        disabled={glasses === 0}
        className="disabled:opacity-40"
        onClick={() => addWater(uid, date, -1)}
      >
        <Minus className="size-5" />
      </IconButton>
      <IconButton
        label="Add a glass"
        className="bg-teal-soft text-teal"
        onClick={() => addWater(uid, date, 1)}
      >
        <Plus className="size-5" />
      </IconButton>
    </div>
  );
}
