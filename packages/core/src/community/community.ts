import { z } from 'zod';
import { NutrientsSchema, UnitSchema, type Nutrients, type Unit } from '../schemas/common';
import { validatePer100g } from '../ai/sanitize';
import { cleanLabel, normalizeFoodName, slugify } from '../nutrition/normalize';
import type { FoodDef } from '../nutrition/types';
import type { FoodItem } from '../schemas/food';
import { applyFatFactor } from '../nutrition/estimate';
import { capitalize, round1 } from '../util';

/*
 * The shared food list: foods that are not in the bundled table, learned from what users
 * log. Only the server writes it. A food joins everyone's list as soon as one person logs
 * it; later loggers refine its numbers (one vote each). What is shared is a generic name
 * and per-100 g numbers: never who logged it or what they typed.
 */

/** People who must log a food before it is shared: 1 = straight into the list. */
export const COMMUNITY_MIN_USERS = 1;
/** Items one request may contribute. */
export const COMMUNITY_MAX_ITEMS = 10;
export const COMMUNITY_ID_PREFIX = 'c:';

/** One food as a user's app proposes it to the shared list. */
export const CommunityContributionSchema = z.object({
  name: z.string().min(1).max(60),
  emoji: z.string().max(8).optional(),
  per100g: NutrientsSchema,
  unit: UnitSchema,
  /** Grams in one `unit` of this food, when known. */
  gramsPerUnit: z.number().positive().max(2000).optional(),
});
export type CommunityContribution = z.infer<typeof CommunityContributionSchema>;

export const ContributeFoodsRequestSchema = z.object({
  items: z.array(CommunityContributionSchema).min(1).max(COMMUNITY_MAX_ITEMS),
});
export type ContributeFoodsRequest = z.infer<typeof ContributeFoodsRequestSchema>;

/** The shared record, `communityFoods/{key}`. */
export interface CommunityFood {
  key: string;
  name: string;
  emoji: string;
  per100g: Nutrients;
  unit: Unit;
  gramsPerUnit?: number;
  /** Distinct users who have logged it. */
  users: number;
  /** Readable by every signed-in user once `users` reaches COMMUNITY_MIN_USERS. */
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

/** The shared key of a food name: "Poha with peanuts" and "poha  with peanut" are one food. */
export function communityKey(name: string): string {
  return slugify(name);
}

// Possessives and personal words: "Mom's dal", "my shake", "Riya's cake", "nani ka achar".
const PERSONAL =
  /(\b\w+['’]s\b)|\b(my|mine|our|ours|mom|mum|mummy|mommy|mother|dad|papa|daddy|father|nani|dadi|nana|dada|amma|appa|bua|mausi|chachi|chacha|wife|husband|bf|gf|boyfriend|girlfriend|friend|homemade by|ka|ki|ke)\b/i;
// Contact details, links and long numbers never belong in a food name.
const CONTACT = /(@|https?:|www\.|\.com\b|\d{5,})/i;

/**
 * Whether a food name is generic enough to share with everyone. Personal names
 * ("Mom's dal tadka") stay in the user's own foods only.
 */
export function isShareableFoodName(raw: string): boolean {
  const name = cleanLabel(raw, 60);
  if (name.length < 3 || name.length > 50) return false;
  if (!/\p{L}{2}/u.test(name)) return false;
  if (PERSONAL.test(name) || CONTACT.test(name)) return false;
  if (name.split(' ').length > 6) return false;
  return normalizeFoodName(name).length >= 3;
}

/** Shareable name and plausible numbers, or null. */
export function cleanContribution(c: CommunityContribution): CommunityContribution | null {
  const name = capitalize(cleanLabel(c.name, 60));
  if (!isShareableFoodName(name)) return null;
  const per100g = validatePer100g(c.per100g);
  if (!per100g || per100g.kcal <= 0) return null;
  return { ...c, name, per100g };
}

const mean = (a: number, b: number, n: number) => round1((a * n + b) / (n + 1));

/**
 * Folds one more user's numbers into the shared record. Each user counts once (the caller
 * checks); a sample far from the current average (more than 2× apart in kcal) still counts
 * the user but does not move the numbers, so one bad estimate can't skew a food.
 */
export function mergeCommunityFood(
  prev: CommunityFood | undefined,
  sample: CommunityContribution,
  at: Date,
): CommunityFood {
  const iso = at.toISOString();
  if (!prev) {
    return {
      key: communityKey(sample.name),
      name: sample.name,
      emoji: sample.emoji || '🍽️',
      per100g: sample.per100g,
      unit: sample.unit,
      ...(sample.gramsPerUnit ? { gramsPerUnit: round1(sample.gramsPerUnit) } : {}),
      users: 1,
      published: COMMUNITY_MIN_USERS <= 1,
      createdAt: iso,
      updatedAt: iso,
    };
  }
  const n = prev.users;
  const ratio = sample.per100g.kcal / Math.max(1, prev.per100g.kcal);
  const agrees = ratio >= 0.5 && ratio <= 2;
  const per100g: Nutrients = agrees
    ? {
        kcal: mean(prev.per100g.kcal, sample.per100g.kcal, n),
        proteinG: mean(prev.per100g.proteinG, sample.per100g.proteinG, n),
        carbsG: mean(prev.per100g.carbsG, sample.per100g.carbsG, n),
        fatG: mean(prev.per100g.fatG, sample.per100g.fatG, n),
      }
    : prev.per100g;
  const gramsPerUnit =
    agrees && sample.unit === prev.unit && sample.gramsPerUnit
      ? prev.gramsPerUnit
        ? mean(prev.gramsPerUnit, sample.gramsPerUnit, n)
        : round1(sample.gramsPerUnit)
      : prev.gramsPerUnit;
  const users = n + 1;
  return {
    ...prev,
    per100g,
    ...(gramsPerUnit ? { gramsPerUnit } : {}),
    users,
    published: users >= COMMUNITY_MIN_USERS,
    updatedAt: iso,
  };
}

/**
 * A published community food as an entry of the app's food list. Its diet is unknown,
 * so it is treated as non-vegetarian: diet-aware sorting never puts it first for a
 * vegetarian, and it is never used for diet-specific suggestions.
 */
export function communityFoodDef(
  f: Pick<CommunityFood, 'key' | 'name' | 'emoji' | 'per100g' | 'unit' | 'gramsPerUnit'>,
): FoodDef {
  return {
    id: `${COMMUNITY_ID_PREFIX}${f.key}`,
    name: f.name,
    aliases: [f.name.toLowerCase()],
    category: 'snack',
    emoji: f.emoji || '🍽️',
    per100g: f.per100g,
    units: f.gramsPerUnit ? { [f.unit]: f.gramsPerUnit } : {},
    defaultUnit: f.gramsPerUnit ? f.unit : 'g',
    diet: 'nonveg',
    source: 'community',
  };
}

/**
 * What a confirmed meal can offer the shared list: foods that are not in any table yet
 * (no food id), have real numbers, and have a shareable name. Personal names are never
 * sent at all, not just rejected by the server.
 */
export function communityContributions(items: readonly FoodItem[]): CommunityContribution[] {
  const out = new Map<string, CommunityContribution>();
  for (const item of items) {
    if (item.foodId !== null || item.needsInput) continue;
    if (!isShareableFoodName(item.name)) continue;
    const per100g = applyFatFactor(item.basis.per100g, item.basis.fatFactor);
    const contribution = cleanContribution({
      name: item.name,
      emoji: item.emoji,
      per100g,
      unit: item.unit,
      ...(item.unit !== 'g' && item.unit !== 'ml' && item.basis.gramsPerUnit > 0
        ? { gramsPerUnit: item.basis.gramsPerUnit }
        : {}),
    });
    if (contribution) out.set(communityKey(contribution.name), contribution);
  }
  return [...out.values()].slice(0, COMMUNITY_MAX_ITEMS);
}
