import { describe, expect, it } from 'vitest';
import { getFoodDb } from '../src/nutrition/foods';
import { buildItemFromAi, buildManualItem, renameItem } from '../src/nutrition/estimate';
import {
  memoryHints,
  quickAdds,
  searchPersonalFoods,
  updateFoodMemory,
} from '../src/memory/memory';
import type { AiFoodItem } from '../src/schemas/ai';
import type { FoodMemory } from '../src/schemas/memory';

const db = getFoodDb();
const at = new Date('2026-12-09T08:00:00Z');

function ai(name: string): AiFoodItem {
  return {
    name,
    canonicalName: name,
    quantity: 1,
    unit: 'bowl',
    quantityStated: true,
    estimatedGrams: null,
    preparation: null,
    oilLevel: 'unknown',
    setting: 'home',
    identification: 'high',
    alternatives: [],
    per100g: null,
    memoryRef: null,
  };
}

describe('renaming an item', () => {
  const dal = buildManualItem(db.byId.get('dal')!, { quantity: 1 });

  it('keeps the estimate and makes it the user’s own food', () => {
    const renamed = renameItem(dal, '  Mom’s dal tadka ', db);
    expect(renamed.name).toBe('Mom’s dal tadka');
    expect(renamed.userNamed).toBe(true);
    expect(renamed.foodId).toBeNull();
    expect(renamed.id).toBe(dal.id);
    expect(renamed.nutrition).toEqual(dal.nutrition);
    expect(renamed.grams).toBe(dal.grams);
  });

  it('switches food when the new name is exactly one in the table', () => {
    const renamed = renameItem(dal, 'rajma', db);
    expect(renamed.foodId).toBe('rajma');
    expect(renamed.name).toBe('rajma');
    expect(renamed.userNamed).toBeUndefined();
    expect(renamed.nutrition.kcal).not.toBe(dal.nutrition.kcal);
  });

  it('ignores empty or unchanged names', () => {
    expect(renameItem(dal, '   ', db)).toBe(dal);
    expect(renameItem(dal, dal.name, db)).toBe(dal);
  });
});

describe('a named food joins the user’s menu', () => {
  const named = renameItem(buildManualItem(db.byId.get('dal')!), 'Mom’s dal tadka', db);
  const memory: FoodMemory = updateFoodMemory(undefined, named, 'lunch', at, true);
  const plain: FoodMemory = {
    ...memory,
    key: 'custom-x',
    label: 'Mystery curry',
    named: undefined,
  };

  it('is remembered under its new name', () => {
    expect(memory.key).toBe('custom-mom-s-dal-tadka');
    expect(memory.label).toBe('Mom’s dal tadka');
    expect(memory.named).toBe(true);
    expect(memory.count).toBe(1);
  });

  it('shows in search, one-tap and the AI’s hints from its first use', () => {
    expect(searchPersonalFoods([memory, plain], 'tadka').map((m) => m.key)).toEqual([memory.key]);
    expect(searchPersonalFoods([plain, memory], 'curry').map((m) => m.key)).toEqual(['custom-x']);
    expect(quickAdds([memory, plain], [], 13).map((q) => q.id)).toEqual([memory.key]);
    expect(memoryHints([memory, plain], []).map((h) => h.label)).toEqual(['Mom’s dal tadka']);
  });

  it('is recognised by name next time instead of a fuzzy table match', () => {
    const item = buildItemFromAi(ai('mom’s dal tadka'), {
      db,
      inputType: 'text',
      memory: new Map([[memory.key, memory]]),
    });
    expect(item.name).toBe('Mom’s dal tadka');
    expect(item.foodId).toBeNull();
    expect(item.basis.nutritionOrigin).toBe('memory');
  });
});
