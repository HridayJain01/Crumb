import { describe, expect, it } from 'vitest';
import {
  COMMUNITY_MIN_USERS,
  cleanContribution,
  communityContributions,
  communityFoodDef,
  communityKey,
  isShareableFoodName,
  mergeCommunityFood,
  type CommunityContribution,
} from '../src/community/community';
import { buildItemFromAi, buildManualItem, renameItem } from '../src/nutrition/estimate';
import { createFoodDb, FOODS, getFoodDb } from '../src/nutrition/foods';
import type { AiFoodItem } from '../src/schemas/ai';

const at = new Date('2026-12-09T08:00:00Z');
const oats = (kcal = 110, over: Partial<CommunityContribution> = {}): CommunityContribution => ({
  name: 'Masala oats',
  emoji: '🥣',
  per100g: { kcal, proteinG: 4, carbsG: 18, fatG: 2.4 },
  unit: 'bowl',
  gramsPerUnit: 200,
  ...over,
});

describe('shareable names', () => {
  it('shares generic food names', () => {
    for (const n of ['Masala oats', 'Paneer bhurji wrap', 'Ragi dosa', 'Chicken shawarma'])
      expect(isShareableFoodName(n), n).toBe(true);
  });

  it('keeps personal, contact-like and junk names private', () => {
    for (const n of [
      'Mom’s dal tadka',
      "Riya's birthday cake",
      'my protein shake',
      'nani ka achar',
      'Dal from friend',
      'call 9876543210',
      'x',
      '1234',
      'www.example.com shake',
    ])
      expect(isShareableFoodName(n), n).toBe(false);
  });

  it('keys names so small differences are one food', () => {
    expect(communityKey('Masala  OATS ')).toBe(communityKey('masala oats'));
  });
});

describe('merging contributions', () => {
  it('adds a food to the list as soon as one user logs it, then averages later users', () => {
    expect(COMMUNITY_MIN_USERS).toBe(1);
    let food = mergeCommunityFood(undefined, oats(100), at);
    expect([food.users, food.published]).toEqual([1, true]);
    food = mergeCommunityFood(food, oats(120), at);
    expect([food.users, food.published]).toEqual([2, true]);
    food = mergeCommunityFood(food, oats(110), at);
    expect([food.users, food.published]).toEqual([3, true]);
    expect(food.per100g.kcal).toBe(110);
  });

  it('counts an outlier user but does not let it move the numbers', () => {
    const food = mergeCommunityFood(mergeCommunityFood(undefined, oats(100), at), oats(450), at);
    expect(food.users).toBe(2);
    expect(food.per100g.kcal).toBe(100);
  });

  it('rejects impossible numbers and personal names before anything is stored', () => {
    expect(
      cleanContribution(oats(110, { per100g: { kcal: 50, proteinG: 30, carbsG: 30, fatG: 30 } })),
    ).toBeNull();
    expect(cleanContribution(oats(110, { name: 'my oats' }))).toBeNull();
    expect(cleanContribution(oats(110, { name: 'masala oats' }))?.name).toBe('Masala oats');
  });
});

describe('what a meal offers the shared list', () => {
  const db = getFoodDb();
  const ai = (name: string): AiFoodItem => ({
    name,
    canonicalName: name,
    quantity: 1,
    unit: 'bowl',
    quantityStated: true,
    estimatedGrams: 200,
    preparation: null,
    oilLevel: 'unknown',
    setting: 'home',
    identification: 'high',
    alternatives: [],
    per100g: { kcal: 110, proteinG: 4, carbsG: 18, fatG: 2.4 },
    memoryRef: null,
  });

  it('offers only unknown foods with real numbers and shareable names', () => {
    const unknown = buildItemFromAi(ai('Qwzx bowl'), { db, inputType: 'text' });
    const known = buildManualItem(db.byId.get('roti')!);
    const personal = renameItem(buildManualItem(db.byId.get('roti')!), 'Mom’s special roti', db);
    const offered = communityContributions([unknown, known, personal]);
    expect(offered.map((c) => c.name)).toEqual(['Qwzx bowl']);
    expect(offered[0]!.per100g.kcal).toBeCloseTo(110, 0);
    expect(offered[0]!.unit).toBe('bowl');
  });
});

describe('community foods in the food list', () => {
  it('become searchable and matchable, without shadowing bundled foods', () => {
    const shared = communityFoodDef({
      key: 'qwzx-bowl',
      name: 'Qwzx bowl',
      emoji: '🥣',
      per100g: { kcal: 110, proteinG: 4, carbsG: 18, fatG: 2.4 },
      unit: 'bowl',
      gramsPerUnit: 200,
    });
    const clash = communityFoodDef({
      ...shared,
      key: 'roti',
      name: 'Roti',
      per100g: { kcal: 999, proteinG: 0, carbsG: 0, fatG: 0 },
    });
    const db = createFoodDb([...FOODS, shared, clash]);
    expect(db.search('qwzx')[0]?.id).toBe('c:qwzx-bowl');
    expect(db.match('qwzx bowl')?.food.source).toBe('community');
    expect(db.match('roti')?.food.id).toBe('roti');
    const item = buildManualItem(shared);
    expect(item.grams).toBe(200);
    expect(item.basis.nutritionOrigin).toBe('community');
    expect(item.foodId).toBe('c:qwzx-bowl');
  });
});
