import { useEffect, useMemo, useState } from 'react';
import { BellRing, ChefHat } from 'lucide-react';
import {
  buildItemFromMemory,
  buildMealDrafts,
  DEFAULT_MEAL_HOURS,
  mealRemindersIcs,
  parseMealText,
  recipeMemory,
  type FoodDb,
  type MealType,
} from '@crumb/core';
import { useMemory, useTemplates } from '../../data/memory';
import { deleteRecipe, saveRecipe } from '../../data/mutations';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { Sheet } from '../../components/ui/Sheet';
import { Stepper } from '../../components/ui/Stepper';
import { useToast } from '../../components/ui/Toast';
import { loadFoodDb } from '../../lib/foods';
import { todayKey } from '../../lib/time';

/**
 * Meal reminders as a calendar file: the phone's calendar alerts reliably every day, with
 * no push server. Times follow the user's usual meals when Crumb has learned them.
 */
export function MealReminders({ uid, timezone }: { uid: string; timezone: string }) {
  const { templates } = useTemplates(uid);
  const hours = { ...DEFAULT_MEAL_HOURS };
  for (const t of templates) {
    if (t.mealType in hours) hours[t.mealType as MealType] = t.typicalHour;
  }
  const times = Object.entries(hours)
    .map(([meal, h]) => `${meal} ${h}:00`)
    .join(', ');

  function download() {
    const ics = mealRemindersIcs(hours, todayKey(timezone), `${location.origin}/log`);
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'crumb-meal-reminders.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <Card>
      <CardHeader
        title="Meal reminders"
        icon={<BellRing className="size-5" />}
        subtitle={`A gentle daily nudge from your calendar: ${times}`}
      />
      <Button size="sm" variant="soft" onClick={download}>
        Add to my calendar
      </Button>
      <p className="mt-2 text-[12px] font-semibold text-muted">
        Opens in your calendar app. Delete the events there to stop them.
      </p>
    </Card>
  );
}

/** "Mom's dal": the whole pot's ingredients, split into servings, then logged by name. */
export function Recipes({ uid }: { uid: string }) {
  const memory = useMemory(uid);
  const recipes = memory.list.filter((m) => m.recipe);
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <CardHeader
        title="Home recipes"
        icon={<ChefHat className="size-5" />}
        subtitle="Save a dish once; then just type its name when you log"
        action={
          <Button size="sm" variant="soft" onClick={() => setOpen(true)}>
            Add
          </Button>
        }
      />
      {recipes.length === 0 ? (
        <p className="text-[14px] font-semibold text-muted">
          Your own dal or sabzi is rarely the table average. Add the ingredients for the whole pot
          and how many it serves.
        </p>
      ) : (
        <ul className="space-y-2">
          {recipes.map((r) => {
            const serving = buildItemFromMemory(r);
            return (
              <li key={r.key} className="flex items-center justify-between gap-2">
                <span>
                  <span className="block text-[15px] font-extrabold">{r.label}</span>
                  <span className="block text-[12px] font-bold text-muted">
                    ~{Math.round(serving.nutrition.kcal)} kcal · ~
                    {Math.round(serving.nutrition.proteinG)} g protein per serving
                  </span>
                </span>
                <Button size="sm" variant="ghost" onClick={() => deleteRecipe(uid, r.key)}>
                  Remove
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <RecipeSheet uid={uid} open={open} onOpenChange={setOpen} />
    </Card>
  );
}

function RecipeSheet({
  uid,
  open,
  onOpenChange,
}: {
  uid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const toast = useToast();
  const [db, setDb] = useState<FoodDb | null>(null);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [servings, setServings] = useState(4);
  useEffect(() => {
    if (open) void loadFoodDb().then(setDb);
  }, [open]);

  // Same offline parser as basic mode: deterministic and free.
  const items = useMemo(
    () =>
      db && text.trim()
        ? buildMealDrafts(parseMealText(text, db), { db, inputType: 'manual', hour: 12 }).flatMap(
            (d) => d.items,
          )
        : [],
    [db, text],
  );
  const unknown = items.filter((i) => i.needsInput).map((i) => i.name);
  const recipe = recipeMemory(name, items, servings, new Date(), text);
  const serving = recipe ? buildItemFromMemory(recipe) : null;

  function save() {
    if (!recipe) return;
    saveRecipe(uid, recipe);
    toast({ message: `Saved. Type “${recipe.label}” when you log it.` });
    setName('');
    setText('');
    setServings(4);
    onOpenChange(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="New home recipe"
      footer={
        <Button block disabled={!recipe} onClick={save}>
          Save recipe
        </Button>
      }
    >
      <div className="space-y-3">
        <Field
          label="Name"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          placeholder="Mom’s dal"
        />
        <div>
          <label
            htmlFor="recipe-ingredients"
            className="mb-1 block text-[13px] font-extrabold text-muted"
          >
            Ingredients for the whole pot
          </label>
          <textarea
            id="recipe-ingredients"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            maxLength={1000}
            placeholder="200 g toor dal, 1 onion, 2 tomatoes, 2 tbsp ghee"
            className="w-full resize-none rounded-2xl border border-line bg-surface p-3 text-[16px] font-bold outline-none focus:border-primary placeholder:text-muted"
          />
          {unknown.length > 0 && (
            <p className="mt-1 text-[12px] font-semibold text-danger">
              Not recognised, left out: {unknown.join(', ')}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-extrabold text-muted">Serves</span>
          <Stepper label="Servings" value={servings} min={1} max={50} onChange={setServings} />
        </div>
        {serving && (
          <p className="rounded-2xl bg-surface-2 p-3 text-[14px] font-bold">
            One serving ≈ {Math.round(serving.grams)} g · ~{Math.round(serving.nutrition.kcal)} kcal
            · ~{Math.round(serving.nutrition.proteinG)} g protein
          </p>
        )}
      </div>
    </Sheet>
  );
}
