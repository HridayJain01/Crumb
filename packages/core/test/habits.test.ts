import { describe, expect, it } from 'vitest';
import { getFoodDb } from '../src/nutrition/foods';
import { buildItemFromAi, buildItemFromMemory } from '../src/nutrition/estimate';
import { buildMealDrafts } from '../src/nutrition/meal';
import { parseMealText } from '../src/parse/meal-text';
import { recipeMemory, updateFoodMemory } from '../src/memory/memory';
import { weightTrend } from '../src/insights/weekly';
import { mealRemindersIcs } from '../src/reminders';

const db = getFoodDb();
const at = new Date('2026-12-04T10:00:00Z');

function ingredients(text: string) {
  return buildMealDrafts(parseMealText(text, db), { db, inputType: 'text', hour: 12 }).flatMap(
    (d) => d.items,
  );
}

describe('recipeMemory', () => {
  const items = ingredients('200 g dal, 1 tbsp ghee');
  const recipe = recipeMemory("Mom's dal", items, 4, at, '200 g dal, 1 tbsp ghee')!;

  it('splits the whole pot into servings', () => {
    const grams = items.reduce((s, i) => s + i.grams, 0);
    const kcal = items.reduce((s, i) => s + i.nutrition.kcal, 0);
    expect(recipe.gramsPerUnit.serving).toBeCloseTo(grams / 4, 0);
    const serving = buildItemFromMemory(recipe, db);
    expect(serving.unit).toBe('serving');
    expect(serving.nutrition.kcal).toBeCloseTo(kcal / 4, -1);
  });

  it('is found by name when typed, and keeps its recipe after logging', () => {
    const typed = buildItemFromAi(
      {
        name: "mom's dal",
        canonicalName: 'lentil curry',
        quantity: 1,
        unit: 'serving',
        quantityStated: true,
        estimatedGrams: null,
        preparation: null,
        oilLevel: 'unknown',
        setting: 'home',
        identification: 'high',
        alternatives: [],
        per100g: null,
        memoryRef: null,
      },
      { db, inputType: 'text', memory: new Map([[recipe.key, recipe]]) },
    );
    expect(typed.grams).toBeCloseTo(recipe.gramsPerUnit.serving!, 0);
    expect(typed.basis.per100g.kcal).toBe(recipe.per100g.kcal);
    expect(updateFoodMemory(recipe, typed, 'lunch', at, false).recipe?.servings).toBe(4);
  });

  it('rejects an empty recipe', () => {
    expect(recipeMemory('', items, 4, at)).toBeNull();
    expect(recipeMemory('Air', [], 4, at)).toBeNull();
  });
});

describe('weightTrend', () => {
  it('compares the latest check-in with the oldest in the window', () => {
    const t = weightTrend([
      { date: '2026-10-01', kg: 80 },
      { date: '2026-11-10', kg: 78.4 },
      { date: '2026-12-01', kg: 77.5 },
      { date: '2026-11-20', kg: 78 },
    ]);
    expect(t?.latest.kg).toBe(77.5);
    expect(t?.changeKg).toBe(-0.9);
    expect(t?.sinceDate).toBe('2026-11-10');
  });
  it('has no change with a single check-in', () => {
    expect(weightTrend([{ date: '2026-12-01', kg: 70 }])?.changeKg).toBeNull();
    expect(weightTrend([])).toBeNull();
  });
});

describe('mealRemindersIcs', () => {
  it('makes one daily event per meal at the given hour', () => {
    const ics = mealRemindersIcs({ breakfast: 8, dinner: 20.4 }, '2026-12-05', 'https://x.app/log');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART:20261205T080000');
    expect(ics).toContain('DTSTART:20261205T200000');
    expect(ics).toContain('RRULE:FREQ=DAILY');
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });
});
