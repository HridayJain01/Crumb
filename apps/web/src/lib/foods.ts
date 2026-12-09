import { communityFoodDef, type CommunityFood, type FoodDb, type FoodDef } from '@crumb/core';

/*
 * The food list: the bundled table (own chunk, precached by the service worker) plus the
 * shared community foods that 3+ users have logged. Community foods come from the local
 * Firestore cache first, so the list is instant and works offline; a fresh copy is
 * fetched once per session in the background and used from the next lookup on.
 * Bundled foods always win a name clash (they are indexed first).
 */

const MAX_COMMUNITY_FOODS = 3000;

let promise: Promise<FoodDb> | null = null;
let refreshStarted = false;

async function build(source: 'cache' | 'server'): Promise<FoodDb> {
  const table = await import('@crumb/core/foods');
  let shared: FoodDef[] = [];
  try {
    // Loaded here, not at the top, so the food table never pulls Firestore in by itself.
    const [{ collection, getDocs, getDocsFromCache, limit, query, where }, { db }] =
      await Promise.all([import('firebase/firestore'), import('./db')]);
    const q = query(
      collection(db, 'communityFoods'),
      where('published', '==', true),
      limit(MAX_COMMUNITY_FOODS),
    );
    const snap = source === 'cache' ? await getDocsFromCache(q) : await getDocs(q);
    shared = snap.docs.map((d) => communityFoodDef(d.data() as CommunityFood));
  } catch {
    /* nothing cached yet, signed out or offline: the bundled table alone */
  }
  return shared.length ? table.createFoodDb([...table.FOODS, ...shared]) : table.getFoodDb();
}

export function loadFoodDb(): Promise<FoodDb> {
  promise ??= build('cache');
  if (!refreshStarted) {
    refreshStarted = true;
    void build('server').then((fresh) => {
      promise = Promise.resolve(fresh);
    });
  }
  return promise;
}
