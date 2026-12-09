import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  buildItemFromMemory,
  buildManualItem,
  fitsDiet,
  searchPersonalFoods,
  type Diet,
  type FoodDb,
  type FoodDef,
  type FoodItem,
  type FoodMemory,
} from '@crumb/core';
import { useProfile } from '../../data/user';
import { useMemory } from '../../data/memory';
import { loadFoodDb } from '../../lib/foods';

/** A pick from the bundled table or from the user's own foods. */
export type FoodPick = { food: FoodDef } | { memory: FoodMemory };

/** The item a pick logs, at the user's usual amount when they have one. */
function itemFromPick(
  pick: FoodPick,
  memory: ReadonlyMap<string, FoodMemory>,
  db?: FoodDb,
): FoodItem {
  return 'food' in pick
    ? buildManualItem(pick.food, { memory: memory.get(pick.food.id) })
    : buildItemFromMemory(pick.memory, db);
}

/**
 * Instant, offline food search over the user's own foods (ones they named or that the AI
 * estimated before) and the bundled table. No AI, no network.
 */
export function FoodSearch({
  onPick,
  diet = 'any',
  autoFocus,
  initialQuery = '',
  placeholder = 'Search foods — roti, dal, paneer…',
}: {
  /** `item` is ready to log; `pick` says where it came from. */
  onPick: (item: FoodItem, pick: FoodPick) => void;
  diet?: Diet;
  autoFocus?: boolean;
  initialQuery?: string;
  placeholder?: string;
}) {
  const [db, setDb] = useState<FoodDb | null>(null);
  const [q, setQ] = useState(initialQuery);
  const { uid } = useProfile();
  const memory = useMemory(uid);
  const mine = useMemo(() => searchPersonalFoods(memory.list, q), [memory.list, q]);
  useEffect(() => {
    void loadFoodDb().then(setDb);
  }, []);

  const results = useMemo(() => {
    if (!db || !q.trim()) return [];
    const found = db.search(q, 8);
    // Show diet-friendly options first without hiding anything the user searched for.
    return [...found].sort((a, b) => Number(fitsDiet(b, diet)) - Number(fitsDiet(a, diet)));
  }, [db, q, diet]);

  return (
    <div>
      <label className="flex h-12 items-center gap-2 rounded-control border border-line bg-surface px-3 focus-within:border-primary">
        <Search className="size-5 text-muted" aria-hidden />
        <input
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          aria-label="Search foods"
          className="h-full w-full bg-transparent text-[16px] font-medium outline-none placeholder:text-muted"
        />
      </label>
      {(mine.length > 0 || results.length > 0) && (
        <ul className="mt-2 divide-y divide-line overflow-hidden rounded-control bg-surface">
          {mine.map((m) => (
            <li key={m.key}>
              <button
                type="button"
                onClick={() => {
                  const pick = { memory: m };
                  onPick(itemFromPick(pick, memory.map, db ?? undefined), pick);
                  setQ('');
                }}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-surface-2"
              >
                <span className="text-2xl" aria-hidden>
                  {m.emoji}
                </span>
                <span className="flex-1">
                  <span className="block text-[15px] font-semibold">
                    {m.label}{' '}
                    <span className="ml-1 rounded-chip bg-primary-soft px-1.5 py-0.5 text-[11px] font-semibold text-primary-ink">
                      Yours
                    </span>
                  </span>
                  <span className="block text-[12px] font-normal text-muted">
                    ~{Math.round(m.per100g.kcal)} kcal · {Math.round(m.per100g.proteinG)} g protein
                    per 100 g
                  </span>
                </span>
              </button>
            </li>
          ))}
          {results.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => {
                  const pick = { food: f };
                  onPick(itemFromPick(pick, memory.map, db ?? undefined), pick);
                  setQ('');
                }}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-surface-2"
              >
                <span className="text-2xl" aria-hidden>
                  {f.emoji}
                </span>
                <span className="flex-1">
                  <span className="block text-[15px] font-semibold">
                    {f.name}
                    {f.source === 'community' && (
                      <span
                        className="ml-2 rounded-chip bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold text-muted"
                        title="Added because several Crumb users logged it"
                      >
                        Community
                      </span>
                    )}
                  </span>
                  <span className="block text-[12px] font-normal text-muted">
                    ~{Math.round(f.per100g.kcal)} kcal · {Math.round(f.per100g.proteinG)} g protein
                    per 100 g
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {db && q.trim() && results.length === 0 && mine.length === 0 && (
        <p className="mt-2 px-1 text-[13px] font-normal text-muted">
          Not in our list yet — describe it in the text box and the AI will estimate it.
        </p>
      )}
    </div>
  );
}
