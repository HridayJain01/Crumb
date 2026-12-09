import { useEffect, useState } from 'react';
import { ChevronDown, Pencil, X } from 'lucide-react';
import {
  buildItemFromMemory,
  foodUnitGrams,
  formatQuantity,
  formatRange,
  recomputeItem,
  recomputeItemWithDb,
  renameItem,
  UNITS,
  type Diet,
  type FoodDb,
  type FoodItem,
  type Unit,
} from '@crumb/core';
import { ConfidenceBadge } from '../../components/ui/Badge';
import { Stepper } from '../../components/ui/Stepper';
import { loadFoodDb } from '../../lib/foods';
import { FoodSearch } from './FoodSearch';

function unitOptions(item: FoodItem, db: FoodDb | null): Unit[] {
  const food = item.foodId ? db?.byId.get(item.foodId) : undefined;
  const own = food ? UNITS.filter((u) => u === 'g' || foodUnitGrams(food, u) !== undefined) : [];
  const set = new Set<Unit>([item.unit, ...own, 'g']);
  if (!food) ['piece', 'bowl', 'glass', 'plate', 'serving'].forEach((u) => set.add(u as Unit));
  return [...set];
}

/** One editable food: amount stepper, unit, grams, variants, provenance. Edits recompute instantly. */
export function ItemRow({
  item,
  onChange,
  onRemove,
  diet,
}: {
  item: FoodItem;
  onChange: (next: FoodItem) => void;
  onRemove: () => void;
  diet: Diet;
}) {
  const [db, setDb] = useState<FoodDb | null>(null);
  const [open, setOpen] = useState(false);
  const [editingGrams, setEditingGrams] = useState(false);
  const [grams, setGrams] = useState(String(Math.round(item.grams)));
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState(item.name);
  const [editingKcal, setEditingKcal] = useState(false);
  const [editingProtein, setEditingProtein] = useState(false);
  const [protein, setProtein] = useState(String(Math.round(item.nutrition.proteinG)));
  useEffect(() => {
    void loadFoodDb().then(setDb);
  }, []);
  useEffect(() => {
    setGrams(String(Math.round(item.grams)));
  }, [item.grams]);
  useEffect(() => {
    setProtein(String(Math.round(item.nutrition.proteinG)));
  }, [item.nutrition.proteinG]);

  const isWeight = item.unit === 'g' || item.unit === 'ml';
  const kcal = item.nutrition.kcal;
  const range = formatRange(item.range.kcal.low, item.range.kcal.high);

  function saveName() {
    setRenaming(false);
    onChange(renameItem(item, newName, db ?? undefined));
  }

  function pickAlternative(name: string) {
    const match = db?.match(name);
    onChange(match ? recomputeItem(item, { food: match.food }) : { ...item, name });
  }

  return (
    <li className="rounded-control bg-surface p-3">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-[28px] leading-none" aria-hidden>
          {item.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            {renaming ? (
              <form
                className="flex min-w-0 flex-1 items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveName();
                }}
              >
                <input
                  autoFocus
                  value={newName}
                  maxLength={60}
                  aria-label={`New name for ${item.name}`}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      e.stopPropagation();
                      setRenaming(false);
                    }
                  }}
                  className="h-9 min-w-0 flex-1 rounded-chip border border-primary bg-surface px-3 text-[15px] font-semibold outline-none"
                />
                <button
                  type="submit"
                  className="h-9 shrink-0 rounded-chip bg-primary px-3 text-[13px] font-semibold text-white"
                >
                  Save
                </button>
              </form>
            ) : (
              <p className="min-w-0 text-[16px] font-semibold leading-tight">
                {item.name}
                {!item.needsInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewName(item.name);
                      setRenaming(true);
                    }}
                    aria-label={`Rename ${item.name}`}
                    title="Call it something else"
                    className="-my-1 ml-1 inline-flex size-7 items-center justify-center rounded-full align-middle text-muted hover:bg-surface-2 hover:text-ink"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                )}
              </p>
            )}
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${item.name}`}
              className="-mt-1 -mr-1 flex size-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2"
            >
              <X className="size-4" />
            </button>
          </div>
          {editingKcal ? (
            <KcalInput
              initial={item.needsInput ? 0 : item.nutrition.kcal}
              amount={formatQuantity(item.quantity, item.unit)}
              onDone={(v) => {
                setEditingKcal(false);
                if (v !== null) onChange(recomputeItem(item, { kcal: v }));
              }}
            />
          ) : item.needsInput ? (
            <p className="mt-0.5 text-[13px] font-medium text-danger">
              Not sure what this is — tell me below, or{' '}
              <button
                type="button"
                onClick={() => setEditingKcal(true)}
                className="font-semibold text-primary-ink underline underline-offset-2"
              >
                enter its calories
              </button>
              .
            </p>
          ) : (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium text-muted">
              <button
                type="button"
                onClick={() => setEditingKcal(true)}
                aria-label={`About ${Math.round(kcal)} kcal for ${formatQuantity(item.quantity, item.unit)}. Tap to set the calories yourself.`}
                className="-mx-1.5 inline-flex items-center gap-1 rounded-chip px-1.5 py-0.5 text-ink tabular hover:bg-surface-2"
              >
                {item.basis.nutritionOrigin === 'user'
                  ? `${Math.round(kcal)} kcal`
                  : `${range === '0' ? '~0' : `~${range}`} kcal`}
                <Pencil className="size-3 text-muted" aria-hidden />
              </button>
              <span aria-hidden>·</span>
              {editingProtein ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const p = Number(protein);
                    if (
                      protein !== '' &&
                      Number.isFinite(p) &&
                      p !== Math.round(item.nutrition.proteinG)
                    ) {
                      onChange(recomputeItem(item, { proteinG: p }));
                    }
                    setEditingProtein(false);
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-chip border border-primary bg-surface px-2"
                >
                  <input
                    autoFocus
                    inputMode="decimal"
                    value={protein}
                    onChange={(e) => setProtein(e.target.value.replace(/[^\d.]/g, ''))}
                    onBlur={(e) => e.currentTarget.form?.requestSubmit()}
                    aria-label={`Protein in ${item.name}, grams`}
                    className="w-10 bg-transparent text-[13px] font-semibold text-ink outline-none tabular"
                  />
                  <span>g protein</span>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingProtein(true)}
                  disabled={item.grams <= 0}
                  className="-mx-1.5 inline-flex items-center gap-1 rounded-chip px-1.5 py-0.5 tabular hover:bg-surface-2 hover:text-ink"
                  aria-label={`${Math.round(item.nutrition.proteinG)} grams protein. Tap to set the protein yourself.`}
                >
                  {Math.round(item.nutrition.proteinG)} g protein
                  <Pencil className="size-3" aria-hidden />
                </button>
              )}
              <ConfidenceBadge level={item.confidence} compact />
            </p>
          )}
        </div>
      </div>

      {item.needsInput ? (
        <div className="mt-3">
          <FoodSearch
            diet={diet}
            initialQuery={item.name}
            placeholder="What is it? e.g. paneer roll"
            onPick={(_, pick) =>
              onChange(
                'food' in pick
                  ? recomputeItem(item, { food: pick.food })
                  : { ...buildItemFromMemory(pick.memory, db ?? undefined), id: item.id },
              )
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!isWeight && (
              <Stepper
                label={`${item.name} amount`}
                value={item.quantity}
                onChange={(quantity) => onChange(recomputeItem(item, { quantity }))}
              />
            )}
            <label className="relative inline-flex h-9 items-center rounded-chip bg-surface-2 pl-3 pr-7 text-[14px] font-semibold">
              <span className="sr-only">Unit</span>
              <select
                value={item.unit}
                onChange={(e) => {
                  const unit = e.target.value as Unit;
                  onChange(
                    db ? recomputeItemWithDb(item, { unit }, db) : recomputeItem(item, { unit }),
                  );
                }}
                className="appearance-none bg-transparent outline-none"
              >
                {unitOptions(item, db).map((u) => (
                  <option key={u} value={u}>
                    {u === 'g'
                      ? 'grams'
                      : u === 'ml'
                        ? 'ml'
                        : formatQuantity(item.quantity, u).replace(/^[\d.]+ /, '')}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2 size-4 text-muted"
                aria-hidden
              />
            </label>
            {editingGrams ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const g = Number(grams);
                  if (g > 0) onChange(recomputeItem(item, { grams: g }));
                  setEditingGrams(false);
                }}
                className="inline-flex h-9 items-center gap-1 rounded-chip border border-primary bg-surface px-3"
              >
                <input
                  autoFocus
                  inputMode="numeric"
                  value={grams}
                  onChange={(e) => setGrams(e.target.value.replace(/\D/g, ''))}
                  onBlur={(e) => e.currentTarget.form?.requestSubmit()}
                  aria-label="Grams"
                  className="w-14 bg-transparent text-[14px] font-semibold outline-none tabular"
                />
                <span className="text-[13px] font-medium text-muted">g</span>
              </form>
            ) : (
              !isWeight && (
                <button
                  type="button"
                  onClick={() => setEditingGrams(true)}
                  className="h-9 rounded-chip px-3 text-[13px] font-medium text-muted underline decoration-dotted underline-offset-4 hover:bg-surface-2"
                  aria-label={`About ${Math.round(item.grams)} grams. Tap to enter exact grams.`}
                >
                  ~{Math.round(item.grams)} g
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className="ml-auto h-9 rounded-chip px-2 text-[13px] font-semibold text-primary-ink hover:bg-primary-soft"
            >
              {open ? 'Hide' : 'Why?'}
            </button>
          </div>

          {item.userNamed && (
            <p className="mt-2 text-[12px] font-bold text-muted">
              Added to your foods as “{item.name}” — same estimate, your name.
            </p>
          )}

          {item.alternatives && item.alternatives.length > 0 && !item.basis.userChoseFood && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[12px] font-medium text-muted">Or was it:</span>
              {item.alternatives.map((alt) => (
                <button
                  key={alt}
                  type="button"
                  onClick={() => pickAlternative(alt)}
                  className="rounded-chip border border-line px-2.5 py-1 text-[12px] font-semibold hover:border-primary"
                >
                  {alt}
                </button>
              ))}
            </div>
          )}

          {open && (
            <ul className="mt-2 space-y-1 rounded-xl bg-surface-2 p-3 text-[13px] font-normal text-muted">
              {item.assumptions.map((a) => (
                <li key={a}>• {a}</li>
              ))}
              <li className="pt-1 text-[12px]">
                ~{Math.round(kcal)} kcal · P {Math.round(item.nutrition.proteinG)} g · C{' '}
                {Math.round(item.nutrition.carbsG)} g · F {Math.round(item.nutrition.fatG)} g (point
                estimate)
              </li>
            </ul>
          )}
        </>
      )}
    </li>
  );
}

/** Calories for this serving, typed by the user; Enter or leaving the field saves it. */
function KcalInput({
  initial,
  amount,
  onDone,
}: {
  initial: number;
  amount: string;
  onDone: (kcal: number | null) => void;
}) {
  const [value, setValue] = useState(initial > 0 ? String(Math.round(initial)) : '');
  const done = () => {
    const n = Number(value);
    onDone(value.trim() && Number.isFinite(n) && n >= 0 ? Math.min(n, 5000) : null);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        done();
      }}
      className="mt-1.5 flex flex-wrap items-center gap-2"
    >
      <span className="inline-flex h-9 items-center gap-1 rounded-chip border border-primary bg-surface px-3">
        <input
          autoFocus
          inputMode="numeric"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
          onBlur={done}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onDone(null);
          }}
          aria-label={`Calories for ${amount}`}
          placeholder="0"
          className="w-16 bg-transparent text-[14px] font-semibold outline-none tabular"
        />
        <span className="text-[13px] font-medium text-muted">kcal</span>
      </span>
      <span className="text-[12px] text-muted">for {amount} · remembered next time</span>
    </form>
  );
}
