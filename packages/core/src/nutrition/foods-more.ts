import type { Unit } from '../schemas/common';
import type { Allergen } from '../schemas/profile';
import { FOODS as BASE } from './foods-data';
import { normalizeFoodName } from './normalize';
import type { FoodCategory, FoodDef, FoodDiet } from './types';

/*
 * The wider catalogue: regional Indian dishes, street food, chains, and everyday packaged
 * brands, per 100 g (or 100 ml) as eaten.
 *
 * - `u` rows use USDA FoodData Central values (public domain).
 * - Brand rows use the typical values printed on the Indian pack. Recipes change, so treat
 *   them like the curated rows: a good centre for the range the app shows.
 * - Everything else is a typical home or restaurant recipe estimate, like the curated table.
 *
 * Compact rows: r(id, name, emoji, category, diet, [kcal, P, C, F], units, defaultUnit,
 * 'alias|alias', flags). Units are 'unit:grams' pairs. Flags: G gluten, D dairy, N nuts,
 * P peanut, S soy, E egg, F fish, H shellfish, o oil varies, j Jain-avoid, l liquid, u USDA.
 * An alias already used by another food is dropped, so the original table keeps its matches.
 */

const ALLERGEN: Record<string, Allergen> = {
  G: 'gluten',
  D: 'dairy',
  N: 'nuts',
  P: 'peanut',
  S: 'soy',
  E: 'egg',
  F: 'fish',
  H: 'shellfish',
};

function r(
  id: string,
  name: string,
  emoji: string,
  category: FoodCategory,
  diet: FoodDiet,
  [kcal, proteinG, carbsG, fatG]: [number, number, number, number],
  units: string,
  defaultUnit: Unit,
  aliases: string,
  flags = '',
  alcoholG?: number,
): FoodDef {
  const allergens = [...flags].flatMap((f) => (ALLERGEN[f] ? [ALLERGEN[f]] : []));
  return {
    id,
    name,
    emoji,
    category,
    diet,
    per100g: alcoholG
      ? { kcal, proteinG, carbsG, fatG, alcoholG }
      : { kcal, proteinG, carbsG, fatG },
    units: Object.fromEntries(
      units.split(',').map((u) => {
        const [k, g] = u.split(':');
        return [k, Number(g)];
      }),
    ) as Partial<Record<Unit, number>>,
    defaultUnit,
    aliases: aliases.split('|'),
    source: flags.includes('u') ? 'usda' : 'curated',
    ...(allergens.length ? { allergens } : {}),
    ...(flags.includes('o') ? { oilSensitive: true } : {}),
    ...(flags.includes('j') ? { jainAvoid: true } : {}),
    ...(flags.includes('l') ? { liquid: true } : {}),
  };
}

// prettier-ignore
const DISHES: FoodDef[] = [
  // ── Breads ────────────────────────────────────────────────────────────────
  r('missi_roti', 'Missi roti', '🫓', 'bread', 'vegan', [290, 11, 46, 7], 'piece:50', 'piece', 'missi roti|besan roti', 'G'),
  r('makki_roti', 'Makki di roti', '🫓', 'bread', 'vegan', [300, 6, 50, 8], 'piece:60', 'piece', 'makki ki roti|makki roti|corn roti|makki di roti'),
  r('ragi_roti', 'Ragi roti', '🫓', 'bread', 'vegan', [250, 6.5, 46, 4.5], 'piece:45', 'piece', 'ragi roti|nachni roti|ragi rotti|finger millet roti'),
  r('rumali_roti', 'Rumali roti', '🫓', 'bread', 'vegan', [280, 8, 52, 4], 'piece:35', 'piece', 'rumali roti|roomali roti', 'G'),
  r('butter_naan', 'Butter naan', '🫓', 'bread', 'veg', [320, 8.5, 47, 11], 'piece:100', 'piece', 'butter naan', 'GD'),
  r('garlic_naan', 'Garlic naan', '🫓', 'bread', 'veg', [310, 8.5, 48, 9], 'piece:100', 'piece', 'garlic naan|lehsuni naan', 'GDj'),
  r('kulcha', 'Kulcha', '🫓', 'bread', 'veg', [300, 8, 50, 7.5], 'piece:80', 'piece', 'kulcha|plain kulcha', 'GD'),
  r('amritsari_kulcha', 'Amritsari kulcha', '🫓', 'bread', 'veg', [290, 7, 42, 10.5], 'piece:130', 'piece', 'amritsari kulcha|aloo kulcha|stuffed kulcha', 'GDoj'),
  r('lachha_paratha', 'Lachha paratha', '🫓', 'bread', 'veg', [340, 7, 45, 15], 'piece:80', 'piece', 'lachha paratha|laccha paratha|lachedar paratha', 'GDo'),
  r('gobi_paratha', 'Gobi paratha', '🫓', 'bread', 'veg', [230, 5.5, 32, 9], 'piece:120', 'piece', 'gobi paratha|cauliflower paratha', 'GDo'),
  r('methi_paratha', 'Methi paratha', '🫓', 'bread', 'vegan', [280, 7, 40, 10.5], 'piece:70', 'piece', 'methi paratha', 'Go'),
  r('mooli_paratha', 'Mooli paratha', '🫓', 'bread', 'veg', [230, 5, 33, 8.5], 'piece:110', 'piece', 'mooli paratha|radish paratha', 'GDoj'),
  r('dal_paratha', 'Dal paratha', '🫓', 'bread', 'vegan', [270, 9, 38, 9], 'piece:100', 'piece', 'dal paratha|daal paratha', 'Go'),
  r('egg_paratha', 'Egg paratha', '🫓', 'bread', 'egg', [260, 9.5, 28, 12.5], 'piece:130', 'piece', 'egg paratha|anda paratha|mughlai paratha', 'GEo'),
  r('kerala_parotta', 'Kerala parotta', '🫓', 'bread', 'vegan', [330, 7, 48, 12], 'piece:90', 'piece', 'kerala parotta|malabar parotta|porotta|parotta|barotta', 'Go'),
  r('luchi', 'Luchi', '🫓', 'bread', 'vegan', [380, 7, 45, 19], 'piece:20', 'piece', 'luchi|loochi', 'Go'),
  r('puran_poli', 'Puran poli', '🫓', 'sweet', 'veg', [300, 7, 50, 8.5], 'piece:80', 'piece', 'puran poli|holige|obbattu', 'GD'),
  r('maska_bun', 'Bun maska', '🍞', 'bread', 'veg', [330, 7.5, 46, 13], 'piece:80', 'piece', 'bun maska|maska bun|bun butter', 'GD'),
  r('garlic_bread', 'Garlic bread', '🥖', 'fast_food', 'veg', [350, 8, 42, 16.5], 'piece:35', 'piece', 'garlic bread|cheesy garlic bread|garlic breadsticks', 'GDj'),
  r('croissant', 'Croissant', '🥐', 'bread', 'egg', [406, 8, 46, 21], 'piece:60', 'piece', 'croissant|croissants', 'GDEu'),

  // ── South Indian & breakfasts ─────────────────────────────────────────────
  r('appam', 'Appam', '🥞', 'breakfast', 'vegan', [160, 2.5, 30, 3], 'piece:60', 'piece', 'appam|palappam|hoppers'),
  r('puttu', 'Puttu', '🍚', 'breakfast', 'vegan', [190, 3.5, 38, 2.5], 'serving:150,piece:150', 'serving', 'puttu|rice puttu'),
  r('idiyappam', 'Idiyappam', '🍜', 'breakfast', 'vegan', [150, 2.5, 33, 0.5], 'piece:40', 'piece', 'idiyappam|string hoppers|nool puttu'),
  r('neer_dosa', 'Neer dosa', '🥞', 'breakfast', 'vegan', [170, 2.5, 33, 3], 'piece:50', 'piece', 'neer dosa'),
  r('rava_dosa', 'Rava dosa', '🥞', 'breakfast', 'vegan', [210, 4.5, 30, 8], 'piece:90', 'piece', 'rava dosa|sooji dosa|suji dosa', 'Go'),
  r('set_dosa', 'Set dosa', '🥞', 'breakfast', 'vegan', [190, 4.5, 34, 4], 'piece:60', 'piece', 'set dosa|sponge dosa'),
  r('pesarattu', 'Pesarattu', '🥞', 'breakfast', 'vegan', [170, 8.5, 24, 4.5], 'piece:90', 'piece', 'pesarattu|moong dal dosa|green gram dosa|moong dosa'),
  r('adai', 'Adai', '🥞', 'breakfast', 'vegan', [200, 8, 28, 6], 'piece:100', 'piece', 'adai|adai dosa'),
  r('rava_idli', 'Rava idli', '🍥', 'breakfast', 'veg', [180, 5, 27, 5.5], 'piece:50', 'piece', 'rava idli|sooji idli|suji idli', 'GD'),
  r('ven_pongal', 'Ven pongal', '🍚', 'breakfast', 'veg', [160, 4.5, 22, 6], 'katori:150,bowl:250', 'katori', 'pongal|ven pongal|khara pongal', 'D'),
  r('sweet_pongal', 'Sweet pongal', '🍚', 'sweet', 'veg', [220, 3.5, 38, 6], 'katori:150', 'katori', 'sweet pongal|sakkarai pongal|chakkara pongal', 'DN'),
  r('semiya_upma', 'Semiya upma', '🍜', 'breakfast', 'vegan', [160, 3.5, 24, 5.5], 'bowl:200,plate:200', 'bowl', 'semiya upma|vermicelli upma|seviyan upma|semiya', 'Go'),
  r('dalia', 'Dalia (savoury)', '🥣', 'breakfast', 'vegan', [110, 3.5, 20, 2], 'bowl:200', 'bowl', 'dalia|daliya|broken wheat|vegetable dalia|bulgur', 'G'),
  r('sabudana_khichdi', 'Sabudana khichdi', '🍚', 'breakfast', 'vegan', [230, 2.5, 38, 8], 'bowl:200,plate:250', 'bowl', 'sabudana khichdi|sago khichdi|sabudana', 'Poj'),
  r('sabudana_vada', 'Sabudana vada', '🧆', 'snack', 'vegan', [280, 3, 36, 14], 'piece:45', 'piece', 'sabudana vada|sago vada', 'Poj'),
  r('thalipeeth', 'Thalipeeth', '🫓', 'breakfast', 'vegan', [260, 8, 38, 8.5], 'piece:100', 'piece', 'thalipeeth|thalipith', 'o'),
  r('handvo', 'Handvo', '🍰', 'breakfast', 'veg', [210, 6.5, 28, 8], 'piece:100,serving:150', 'piece', 'handvo|handva', 'Do'),
  r('khandvi', 'Khandvi', '🌀', 'snack', 'veg', [180, 7, 20, 8], 'piece:25,plate:150', 'piece', 'khandvi|suralichi vadi|patuli', 'D'),
  r('khaman', 'Khaman', '🟨', 'breakfast', 'vegan', [175, 7.5, 26, 4.5], 'piece:35', 'piece', 'khaman|nylon khaman|khaman dhokla'),
  r('muthia', 'Muthia', '🟩', 'snack', 'vegan', [200, 5.5, 28, 7.5], 'piece:30', 'piece', 'muthia|muthiya|methi muthia|dudhi muthia', 'G'),
  r('bread_omelette', 'Bread omelette', '🍳', 'breakfast', 'egg', [230, 10, 22, 11], 'plate:180,piece:180', 'plate', 'bread omelette|bread omlet|bread anda', 'GE'),
  r('ragi_malt', 'Ragi malt', '🥛', 'beverage', 'veg', [70, 2.5, 12, 1.5], 'glass:250', 'glass', 'ragi malt|ragi java|ragi porridge|ragi ambli|ragi kanji', 'Dl'),
  r('millet_cooked', 'Millet (cooked)', '🍚', 'rice', 'vegan', [120, 3.5, 23, 1.5], 'bowl:180,cup:180', 'bowl', 'millet|foxtail millet|kodo millet|little millet|thinai|navane|samai|millet rice'),
  r('quinoa', 'Quinoa (cooked)', '🍚', 'rice', 'vegan', [120, 4.4, 21.3, 1.9], 'bowl:185,cup:185', 'bowl', 'quinoa', 'u'),

  // ── Rice plates ───────────────────────────────────────────────────────────
  r('bisi_bele_bath', 'Bisi bele bath', '🍛', 'rice', 'veg', [140, 4.5, 21, 4.5], 'bowl:250,plate:300', 'bowl', 'bisi bele bath|bisibelebath|bisi bele bhath', 'Do'),
  r('tamarind_rice', 'Tamarind rice (puliyogare)', '🍛', 'rice', 'vegan', [190, 3, 31, 6], 'bowl:200,plate:250', 'bowl', 'puliyogare|puliyodharai|tamarind rice|pulihora', 'Po'),
  r('coconut_rice', 'Coconut rice', '🍚', 'rice', 'vegan', [200, 3, 28, 8.5], 'bowl:200,plate:250', 'bowl', 'coconut rice|thengai sadam'),
  r('tomato_rice', 'Tomato rice', '🍛', 'rice', 'vegan', [160, 3, 27, 4.5], 'bowl:200,plate:250', 'bowl', 'tomato rice|tomato bath|thakkali sadam', 'oj'),
  r('vangi_bath', 'Vangi bath', '🍛', 'rice', 'vegan', [170, 3, 27, 5.5], 'bowl:200,plate:250', 'bowl', 'vangi bath|brinjal rice', 'o'),
  r('matar_pulao', 'Matar pulao', '🍚', 'rice', 'vegan', [155, 3.5, 26, 4], 'bowl:200,plate:250', 'plate', 'matar pulao|peas pulao|green peas pulao|matar chawal'),
  r('tahiri', 'Tahiri', '🍛', 'rice', 'vegan', [150, 3, 25, 4], 'plate:300,bowl:200', 'plate', 'tahiri|tehri|tehari', 'oj'),
  r('egg_fried_rice', 'Egg fried rice', '🍳', 'rice', 'egg', [180, 5.5, 26, 6], 'plate:300,bowl:200', 'plate', 'egg fried rice', 'ESo'),
  r('chicken_fried_rice', 'Chicken fried rice', '🍛', 'rice', 'nonveg', [185, 8, 24, 6.5], 'plate:300,bowl:200', 'plate', 'chicken fried rice', 'So'),
  r('schezwan_fried_rice', 'Schezwan fried rice', '🍛', 'rice', 'vegan', [190, 3.5, 29, 6.5], 'plate:300,bowl:200', 'plate', 'schezwan fried rice|szechuan fried rice|schezwan rice|triple schezwan rice', 'Soj'),
  r('egg_biryani', 'Egg biryani', '🍛', 'rice', 'egg', [175, 6, 25, 5.5], 'plate:350', 'plate', 'egg biryani|anda biryani', 'Eo'),
  r('paneer_biryani', 'Paneer biryani', '🍛', 'rice', 'veg', [190, 7, 24, 7.5], 'plate:350', 'plate', 'paneer biryani', 'Do'),
  r('prawn_biryani', 'Prawn biryani', '🍤', 'rice', 'nonveg', [170, 8.5, 23, 5], 'plate:350', 'plate', 'prawn biryani|shrimp biryani', 'Ho'),
  r('fish_biryani', 'Fish biryani', '🐟', 'rice', 'nonveg', [170, 9, 22, 5], 'plate:350', 'plate', 'fish biryani', 'Fo'),

  // ── Regional mains ────────────────────────────────────────────────────────
  r('chole_bhature', 'Chole bhature', '🍛', 'fast_food', 'veg', [270, 7, 30, 13.5], 'plate:350', 'plate', 'chole bhature|chole bhatura|chhole bhature', 'GDo'),
  r('puri_bhaji', 'Puri bhaji', '🍛', 'breakfast', 'vegan', [250, 4.5, 30, 12.5], 'plate:250', 'plate', 'puri bhaji|poori bhaji|puri sabzi|poori masala|poori sagu', 'Goj'),
  r('misal_pav', 'Misal pav', '🍛', 'fast_food', 'vegan', [190, 6.5, 24, 7.5], 'plate:350', 'plate', 'misal pav|misal|missal pav', 'Goj'),
  r('litti_chokha', 'Litti chokha', '🍘', 'bread', 'veg', [260, 8, 36, 9.5], 'piece:90,plate:300', 'piece', 'litti chokha|litti', 'GDoj'),
  r('dal_baati', 'Dal baati churma', '🍛', 'bread', 'veg', [330, 8.5, 40, 15], 'plate:350,piece:80', 'plate', 'dal baati|dal bati|dal baati churma|baati', 'GDo'),
  r('dal_dhokli', 'Dal dhokli', '🍲', 'dal', 'vegan', [120, 4, 18, 3.5], 'bowl:300', 'bowl', 'dal dhokli|dal dhokri|varan phal', 'Go'),
  r('undhiyu', 'Undhiyu', '🥘', 'veg', 'vegan', [160, 4, 15, 9.5], 'katori:150,bowl:200', 'katori', 'undhiyu|undhiya', 'oj'),
  r('sev_tameta', 'Sev tameta nu shaak', '🍅', 'veg', 'vegan', [160, 4, 13, 10.5], 'katori:150', 'katori', 'sev tameta|sev tamatar|sev tamatar sabzi', 'o'),
  r('gatte_ki_sabzi', 'Gatte ki sabzi', '🥘', 'curry', 'veg', [170, 6.5, 14, 10], 'katori:150', 'katori', 'gatte ki sabzi|gatte|gatta curry', 'Do'),
  r('pithla', 'Pithla', '🥘', 'curry', 'vegan', [140, 6, 12, 7.5], 'katori:150', 'katori', 'pithla|pitla|zunka|jhunka', 'o'),
  r('usal', 'Usal', '🥘', 'dal', 'vegan', [120, 6, 15, 4], 'katori:150', 'katori', 'usal|matki usal|sprouts usal|matki', 'oj'),
  r('sabut_moong', 'Sabut moong dal', '🥣', 'dal', 'vegan', [110, 7, 15, 2.5], 'katori:150,bowl:250', 'katori', 'sabut moong|whole moong|green moong dal|moong curry|moong masala'),
  r('lobia', 'Lobia curry', '🥣', 'dal', 'vegan', [120, 7, 15, 3.5], 'katori:150,bowl:250', 'katori', 'lobia|lobia masala|black eyed peas curry|chawli|rongi'),
  r('kala_chana', 'Kala chana curry', '🥣', 'dal', 'vegan', [140, 7.5, 18, 4.5], 'katori:150,bowl:250', 'katori', 'kala chana|black chana|kala chana masala|chana curry|ghugni'),

  // ── Vegetable curries ─────────────────────────────────────────────────────
  r('kadai_paneer', 'Kadai paneer', '🧀', 'curry', 'veg', [220, 9, 8, 17], 'katori:150', 'katori', 'kadai paneer|karahi paneer|kadhai paneer|paneer do pyaza', 'Doj'),
  r('shahi_paneer', 'Shahi paneer', '🧀', 'curry', 'veg', [240, 8.5, 9, 19.5], 'katori:150', 'katori', 'shahi paneer|paneer korma|paneer makhanwala', 'DNo'),
  r('methi_malai_matar', 'Methi malai matar', '🥘', 'curry', 'veg', [180, 5, 11, 13], 'katori:150', 'katori', 'methi malai matar|methi matar malai', 'Do'),
  r('dum_aloo', 'Dum aloo', '🥔', 'curry', 'vegan', [150, 2.5, 16, 8.5], 'katori:150', 'katori', 'dum aloo|aloo dum|kashmiri dum aloo', 'oj'),
  r('aloo_matar', 'Aloo matar', '🥔', 'curry', 'vegan', [110, 3, 14, 5], 'katori:150', 'katori', 'aloo matar|aloo mutter|matar aloo', 'oj'),
  r('aloo_methi', 'Aloo methi', '🥔', 'veg', 'vegan', [120, 2.5, 13, 6.5], 'katori:150', 'katori', 'aloo methi|methi aloo', 'oj'),
  r('navratan_korma', 'Navratan korma', '🥘', 'curry', 'veg', [170, 4, 12, 12], 'katori:150', 'katori', 'navratan korma|veg korma|vegetable korma', 'DNo'),
  r('veg_kolhapuri', 'Veg kolhapuri', '🥘', 'curry', 'vegan', [130, 3, 10, 9], 'katori:150', 'katori', 'veg kolhapuri|vegetable kolhapuri|veg handi|veg jalfrezi|veg makhanwala', 'oj'),
  r('karela', 'Karela sabzi', '🥒', 'veg', 'vegan', [110, 2, 9, 7.5], 'katori:100', 'katori', 'karela|karela sabzi|bitter gourd|bitter gourd sabzi', 'o'),
  r('tinda', 'Tinda sabzi', '🥘', 'veg', 'vegan', [70, 1.3, 6, 4.5], 'katori:150', 'katori', 'tinda|tinda sabzi|round gourd', 'o'),
  r('turai', 'Turai sabzi', '🥘', 'veg', 'vegan', [65, 1.2, 5.5, 4.3], 'katori:150', 'katori', 'turai|tori|ridge gourd|turiya|dodka', 'o'),
  r('arbi', 'Arbi sabzi', '🥔', 'veg', 'vegan', [140, 2, 17, 7], 'katori:150', 'katori', 'arbi|arbi fry|colocasia|arvi', 'oj'),
  r('kaddu', 'Kaddu sabzi', '🎃', 'veg', 'vegan', [85, 1.2, 10, 4.5], 'katori:150', 'katori', 'kaddu|kaddu ki sabzi|pumpkin sabzi|petha sabzi|khatta meetha kaddu', 'o'),
  r('beans_poriyal', 'Beans poriyal', '🫛', 'veg', 'vegan', [90, 2.5, 8, 5.5], 'katori:100', 'katori', 'beans|beans poriyal|beans sabzi|french beans|beans thoran', 'o'),
  r('avial', 'Avial', '🥘', 'veg', 'veg', [120, 2.5, 9, 8.5], 'katori:150', 'katori', 'avial|aviyal', 'Doj'),
  r('sarson_ka_saag', 'Sarson ka saag', '🥬', 'veg', 'veg', [110, 3.5, 7, 7.5], 'katori:150', 'katori', 'sarson ka saag|saag|sarson saag|mustard greens', 'Do'),
  r('mushroom_masala', 'Mushroom masala', '🍄', 'curry', 'veg', [120, 3.5, 7, 9], 'katori:150', 'katori', 'mushroom masala|mushroom curry|mushroom matar|kadai mushroom', 'Doj'),
  r('aloo_posto', 'Aloo posto', '🥔', 'veg', 'vegan', [170, 3, 15, 11], 'katori:150', 'katori', 'aloo posto|posto', 'oj'),

  // ── Chicken, mutton, fish ─────────────────────────────────────────────────
  r('chicken_tikka_masala', 'Chicken tikka masala', '🍗', 'nonveg', 'nonveg', [170, 14, 6, 10], 'katori:150', 'katori', 'chicken tikka masala|tikka masala', 'Do'),
  r('kadai_chicken', 'Kadai chicken', '🍗', 'nonveg', 'nonveg', [170, 15, 5, 10], 'katori:150', 'katori', 'kadai chicken|karahi chicken|chicken kadai|chicken kadhai', 'o'),
  r('chicken_korma', 'Chicken korma', '🍗', 'nonveg', 'nonveg', [200, 13, 6, 14], 'katori:150', 'katori', 'chicken korma|mughlai chicken|chicken changezi', 'DNo'),
  r('chicken_chettinad', 'Chicken chettinad', '🍗', 'nonveg', 'nonveg', [180, 15, 5, 11], 'katori:150', 'katori', 'chicken chettinad|chettinad chicken|pepper chicken|kozhi curry|chicken sukka', 'o'),
  r('chicken_tikka', 'Chicken tikka', '🍢', 'nonveg', 'nonveg', [180, 25, 4, 7], 'piece:30,plate:200', 'piece', 'chicken tikka|malai tikka|reshmi kebab|chicken malai tikka|hariyali tikka', 'D'),
  r('seekh_kebab', 'Seekh kebab', '🍢', 'nonveg', 'nonveg', [220, 18, 5, 14], 'piece:40', 'piece', 'seekh kebab|seekh kabab|chicken seekh kebab|mutton seekh kebab|seekh', 'o'),
  r('shami_kebab', 'Shami kebab', '🍢', 'nonveg', 'nonveg', [220, 14, 10, 14], 'piece:45', 'piece', 'shami kebab|shami kabab|galouti kebab|galauti kebab', 'o'),
  r('chicken_65', 'Chicken 65', '🍗', 'nonveg', 'nonveg', [250, 20, 10, 14.5], 'plate:200,piece:25', 'plate', 'chicken 65|chicken sixty five|chicken lollipop|chicken pakora', 'o'),
  r('chilli_chicken', 'Chilli chicken', '🌶️', 'nonveg', 'nonveg', [210, 16, 10, 12], 'plate:250', 'plate', 'chilli chicken|chili chicken|chicken manchurian|dragon chicken', 'GSo'),
  r('fried_chicken', 'Fried chicken', '🍗', 'fast_food', 'nonveg', [260, 18, 9, 17], 'piece:120', 'piece', 'fried chicken|kfc|kfc chicken|chicken bucket|hot wings|chicken wings', 'Go'),
  r('chicken_nuggets', 'Chicken nuggets', '🍗', 'fast_food', 'nonveg', [290, 15, 17, 18], 'piece:17', 'piece', 'chicken nuggets|nuggets|mcnuggets|chicken nugget|chicken popcorn', 'Go'),
  r('chicken_sausage', 'Chicken sausage', '🌭', 'nonveg', 'nonveg', [230, 13, 5, 17.5], 'piece:30', 'piece', 'sausage|chicken sausage|sausages|hot dog'),
  r('chicken_salami', 'Chicken salami', '🥓', 'nonveg', 'nonveg', [210, 14, 4, 15], 'slice:15', 'slice', 'salami|chicken salami|ham|cold cuts'),
  r('liver_fry', 'Chicken liver fry', '🍖', 'nonveg', 'nonveg', [170, 18, 4, 9], 'katori:100', 'katori', 'liver fry|chicken liver|kaleji|kaleji fry', 'o'),
  r('rogan_josh', 'Rogan josh', '🍖', 'nonveg', 'nonveg', [190, 14, 4, 13], 'katori:150', 'katori', 'rogan josh|mutton rogan josh|lamb rogan josh', 'Do'),
  r('nihari', 'Nihari', '🍖', 'nonveg', 'nonveg', [190, 14, 5, 12.5], 'katori:150,bowl:250', 'katori', 'nihari|paya|nalli nihari|paya soup', 'o'),
  r('haleem', 'Haleem', '🍲', 'nonveg', 'nonveg', [170, 10, 15, 7.5], 'bowl:250', 'bowl', 'haleem|harees|mutton haleem|chicken haleem', 'Go'),
  r('prawn_fry', 'Prawns fry', '🍤', 'nonveg', 'nonveg', [200, 18, 6, 11.5], 'katori:100,plate:150', 'katori', 'prawn fry|prawns fry|chemmeen fry|jhinga fry|prawn masala fry', 'Ho'),
  r('crab_curry', 'Crab curry', '🦀', 'nonveg', 'nonveg', [110, 10, 4, 6], 'katori:150', 'katori', 'crab curry|crab masala|kekda', 'Ho'),
  r('pomfret_fry', 'Pomfret / surmai fry', '🐟', 'nonveg', 'nonveg', [220, 20, 5, 13], 'piece:120', 'piece', 'pomfret|pomfret fry|surmai fry|bangda fry|rava fish fry|kingfish fry', 'Fo'),
  r('machher_jhol', 'Machher jhol', '🐟', 'nonveg', 'nonveg', [110, 12, 4, 5.5], 'katori:150', 'katori', 'machher jhol|macher jhol|bengali fish curry|maacher jhol|rohu curry', 'Fo'),
  r('egg_roll', 'Egg roll', '🌯', 'fast_food', 'egg', [240, 9, 24, 12], 'piece:150', 'piece', 'egg roll|anda roll', 'GEo'),
  r('chicken_shawarma', 'Chicken shawarma', '🌯', 'fast_food', 'nonveg', [220, 12, 22, 9.5], 'piece:250', 'piece', 'shawarma|chicken shawarma|shawarma roll', 'GEo'),
  r('chicken_burger', 'Chicken burger', '🍔', 'fast_food', 'nonveg', [250, 12, 25, 11.5], 'piece:170', 'piece', 'chicken burger|mcchicken|zinger|zinger burger|chicken zinger|whopper', 'GEo'),
  r('chicken_pizza', 'Chicken pizza', '🍕', 'fast_food', 'nonveg', [270, 12, 28, 12], 'slice:110', 'slice', 'chicken pizza|pepperoni pizza|non veg pizza|chicken tikka pizza', 'GD'),

  // ── Indo-Chinese & cafe ───────────────────────────────────────────────────
  r('gobi_manchurian', 'Gobi manchurian', '🥦', 'fast_food', 'vegan', [190, 3.5, 20, 11], 'plate:200', 'plate', 'gobi manchurian|cauliflower manchurian|veg manchurian|manchurian', 'GSoj'),
  r('chilli_paneer', 'Chilli paneer', '🌶️', 'fast_food', 'veg', [250, 11, 10, 19], 'plate:200', 'plate', 'chilli paneer|chili paneer|paneer chilli', 'DSo'),
  r('spring_roll', 'Spring roll', '🥟', 'fast_food', 'vegan', [240, 4.5, 28, 12.5], 'piece:50', 'piece', 'spring roll|spring rolls|veg spring roll', 'Go'),
  r('fried_momos', 'Fried momos', '🥟', 'fast_food', 'veg', [260, 8, 28, 13], 'piece:30', 'piece', 'fried momos|kurkure momos|fried momo', 'Go'),
  r('thukpa', 'Thukpa', '🍜', 'fast_food', 'vegan', [75, 4, 11, 1.8], 'bowl:350', 'bowl', 'thukpa|noodle soup', 'G'),
  r('manchow_soup', 'Manchow / hot and sour soup', '🍲', 'beverage', 'vegan', [55, 1.5, 7, 2.3], 'bowl:250', 'bowl', 'manchow soup|hot and sour soup|sweet corn soup|veg soup', 'GSl'),
  r('tomato_soup', 'Tomato soup', '🍅', 'beverage', 'veg', [60, 1.5, 8, 2.5], 'bowl:250', 'bowl', 'tomato soup|cream of tomato|tomato shorba', 'Dl'),
  r('chicken_soup', 'Chicken soup', '🍲', 'nonveg', 'nonveg', [45, 4, 3, 2], 'bowl:250', 'bowl', 'chicken soup|chicken clear soup|chicken broth|yakhni|chicken manchow soup', 'l'),
  r('cheese_sandwich', 'Grilled cheese sandwich', '🥪', 'fast_food', 'veg', [300, 11, 30, 15], 'piece:130', 'piece', 'cheese sandwich|grilled cheese sandwich|grilled sandwich|cheese toast', 'GD'),
  r('sub_sandwich', 'Sub sandwich (6-inch)', '🥖', 'fast_food', 'veg', [200, 9, 28, 5.5], 'piece:230', 'piece', 'subway|sub|footlong|6 inch sub|veggie delite|sub sandwich', 'G'),
  r('mcaloo_tikki', 'Aloo tikki burger', '🍔', 'fast_food', 'veg', [230, 5, 32, 9], 'piece:145', 'piece', 'mcaloo tikki|mc aloo tikki|aloo tikki burger', 'Gj'),
  r('veg_puff', 'Veg puff', '🥐', 'snack', 'vegan', [300, 5, 30, 18], 'piece:90', 'piece', 'veg puff|puff|aloo puff|patties|vegetable puff|egg puff|puffs', 'Gj'),
  r('khari', 'Khari biscuit', '🥐', 'snack', 'veg', [540, 8, 50, 34], 'piece:10', 'piece', 'khari|khari biscuit|puff biscuit', 'GD'),
  r('choco_lava', 'Choco lava cake', '🍫', 'sweet', 'egg', [380, 5, 45, 20], 'piece:100', 'piece', 'choco lava|choco lava cake|lava cake', 'GDE'),
  r('brownie', 'Brownie', '🍫', 'sweet', 'egg', [450, 5.5, 56, 23], 'piece:60', 'piece', 'brownie|chocolate brownie|brownies|walnut brownie', 'GDE'),
  r('pastry', 'Cream pastry', '🍰', 'sweet', 'egg', [340, 4, 42, 17.5], 'piece:90', 'piece', 'pastry|cream pastry|black forest pastry|pineapple pastry|truffle pastry', 'GDE'),
  r('donut', 'Doughnut', '🍩', 'sweet', 'egg', [420, 5, 48, 23], 'piece:60', 'piece', 'donut|doughnut|doughnuts', 'GDE'),
  r('muffin', 'Muffin / cupcake', '🧁', 'sweet', 'egg', [380, 5.5, 50, 18], 'piece:80', 'piece', 'muffin|cupcake|muffins|chocolate muffin', 'GDE'),

  // ── Chaat & street snacks ─────────────────────────────────────────────────
  r('sev_puri', 'Sev puri', '🥙', 'snack', 'vegan', [290, 5.5, 36, 14], 'plate:150', 'plate', 'sev puri|sev batata puri', 'Goj'),
  r('dahi_puri', 'Dahi puri', '🥙', 'snack', 'veg', [210, 5, 30, 7.5], 'plate:180', 'plate', 'dahi puri|dahi batata puri', 'GDj'),
  r('dahi_vada', 'Dahi vada', '🥣', 'snack', 'veg', [160, 6, 20, 6], 'piece:80,plate:200', 'piece', 'dahi vada|dahi bhalla|dahi bada|dahi vade', 'D'),
  r('papdi_chaat', 'Papdi chaat', '🥙', 'snack', 'veg', [230, 5.5, 30, 10], 'plate:180', 'plate', 'papdi chaat|papri chaat|chaat|samosa chaat|aloo chaat', 'GDj'),
  r('aloo_tikki', 'Aloo tikki', '🥔', 'snack', 'vegan', [190, 3, 26, 8.5], 'piece:70', 'piece', 'aloo tikki|alu tikki|aloo patty|tikki chaat|aloo tikki chaat', 'oj'),
  r('ragda_pattice', 'Ragda pattice', '🥙', 'snack', 'vegan', [160, 5, 24, 5], 'plate:250', 'plate', 'ragda pattice|ragda patties|ragda', 'oj'),
  r('dabeli', 'Dabeli', '🍔', 'fast_food', 'veg', [250, 5, 36, 9.5], 'piece:120', 'piece', 'dabeli|kutchi dabeli', 'GDPoj'),
  r('bread_pakora', 'Bread pakora', '🍞', 'snack', 'vegan', [270, 6, 30, 14], 'piece:80', 'piece', 'bread pakora|bread pakoda|bread bajji', 'Goj'),
  r('paneer_pakora', 'Paneer pakora', '🧀', 'snack', 'veg', [300, 11, 15, 22], 'piece:35', 'piece', 'paneer pakora|paneer pakoda', 'Do'),
  r('mirchi_bajji', 'Mirchi bajji', '🌶️', 'snack', 'vegan', [240, 4.5, 22, 15], 'piece:50', 'piece', 'mirchi bajji|mirchi bhajji|mirchi vada|chilli bajji|mirchi pakoda', 'o'),
  r('fafda', 'Fafda', '🥨', 'snack', 'vegan', [520, 13, 48, 30], 'piece:15,handful:30', 'handful', 'fafda|fafda gathiya|gathiya'),
  r('murukku', 'Murukku / chakli', '🥨', 'snack', 'vegan', [520, 9, 56, 29], 'piece:15,handful:30', 'piece', 'murukku|chakli|chakri|muruku|chakkuli'),
  r('mathri', 'Mathri', '🍪', 'snack', 'vegan', [520, 8, 52, 31], 'piece:15', 'piece', 'mathri|mathiya|matthi', 'G'),
  r('sev', 'Sev', '🥨', 'snack', 'vegan', [550, 14, 45, 35], 'handful:30,tbsp:8', 'handful', 'sev|nylon sev|besan sev|ratlami sev'),
  r('banana_chips', 'Banana chips', '🍌', 'snack', 'vegan', [520, 2.3, 58, 32], 'handful:30', 'handful', 'banana chips|kerala banana chips|nendran chips|kele ke chips'),
  r('moong_dal_namkeen', 'Moong dal namkeen', '🥜', 'snack', 'vegan', [520, 20, 45, 29], 'handful:30', 'handful', 'moong dal namkeen|fried moong dal|salted moong dal'),
  r('masala_peanuts', 'Masala peanuts', '🥜', 'snack', 'vegan', [540, 20, 30, 38], 'handful:30', 'handful', 'masala peanuts|coated peanuts|masala shengdana|masala groundnut', 'P'),
  r('chana_jor_garam', 'Chana jor garam', '🫘', 'snack', 'vegan', [400, 18, 52, 13], 'handful:30', 'handful', 'chana jor garam|chana chor garam'),
  r('pickle', 'Pickle (achar)', '🫙', 'fat', 'vegan', [200, 1.5, 6, 19], 'tsp:8,tbsp:20', 'tsp', 'achar|pickle|mango pickle|aam ka achar|nimbu achar|lime pickle|achaar'),
  r('imli_chutney', 'Imli chutney', '🫙', 'sweet', 'vegan', [240, 1, 58, 0.3], 'tbsp:20', 'tbsp', 'imli chutney|saunth|tamarind chutney|meethi chutney'),
  r('podi', 'Podi (gunpowder)', '🌶️', 'snack', 'vegan', [380, 18, 40, 16], 'tbsp:10,tsp:4', 'tbsp', 'podi|gunpowder|milagai podi|idli podi|chutney powder'),
  r('ketchup', 'Tomato ketchup', '🍅', 'sweet', 'vegan', [110, 1.2, 26, 0.2], 'tbsp:15,tsp:5', 'tbsp', 'ketchup|tomato ketchup|kissan ketchup|maggi ketchup|tomato sauce'),
  r('mayonnaise', 'Mayonnaise (eggless)', '🫙', 'fat', 'veg', [600, 0.5, 8, 62.5], 'tbsp:15,tsp:5', 'tbsp', 'mayo|mayonnaise|veeba mayo|veg mayo|eggless mayo|funfoods mayo', 'D'),
  r('schezwan_sauce', 'Schezwan chutney', '🌶️', 'fat', 'vegan', [150, 1.5, 15, 9.5], 'tbsp:15', 'tbsp', 'schezwan sauce|schezwan chutney|chings schezwan', 'j'),

  // ── Sweets ───────────────────────────────────────────────────────────────
  r('mishti_doi', 'Mishti doi', '🍮', 'sweet', 'veg', [140, 4, 22, 4], 'katori:100', 'katori', 'mishti doi|mishti dahi|sweet curd|sweet dahi', 'D'),
  r('sandesh', 'Sandesh', '🍬', 'sweet', 'veg', [300, 10, 40, 11], 'piece:30', 'piece', 'sandesh|sondesh', 'D'),
  r('rasmalai', 'Rasmalai', '🍮', 'sweet', 'veg', [200, 6, 26, 8], 'piece:60', 'piece', 'rasmalai|ras malai', 'DN'),
  r('kaju_katli', 'Kaju katli', '💠', 'sweet', 'veg', [470, 11, 52, 24], 'piece:15', 'piece', 'kaju katli|kaju katri|kaju barfi', 'N'),
  r('peda', 'Peda', '🍬', 'sweet', 'veg', [400, 9, 58, 15], 'piece:25', 'piece', 'peda|pera|mathura peda|doodh peda', 'D'),
  r('mysore_pak', 'Mysore pak', '🟨', 'sweet', 'veg', [560, 6, 46, 40], 'piece:30', 'piece', 'mysore pak|mysorepak', 'D'),
  r('gajar_halwa', 'Gajar halwa', '🥕', 'sweet', 'veg', [230, 4, 28, 11.5], 'katori:125', 'katori', 'gajar halwa|gajar ka halwa|carrot halwa', 'DNj'),
  r('moong_dal_halwa', 'Moong dal halwa', '🍯', 'sweet', 'veg', [420, 7, 45, 24], 'katori:100', 'katori', 'moong dal halwa|moong halwa', 'DN'),
  r('shrikhand', 'Shrikhand', '🍮', 'sweet', 'veg', [260, 6, 40, 8], 'katori:100', 'katori', 'shrikhand|amrakhand|matho', 'D'),
  r('basundi', 'Basundi / rabri', '🍮', 'sweet', 'veg', [230, 6.5, 25, 11.5], 'katori:100', 'katori', 'basundi|rabri|rabdi', 'DN'),
  r('payasam', 'Payasam / seviyan kheer', '🍮', 'sweet', 'veg', [160, 4, 26, 4.5], 'katori:150', 'katori', 'payasam|semiya payasam|seviyan kheer|vermicelli kheer|sheer khurma|seviyan', 'GDN'),
  r('modak', 'Modak', '🥟', 'sweet', 'veg', [270, 3.5, 40, 11], 'piece:35', 'piece', 'modak|ukadiche modak|ukdiche modak', 'D'),
  r('malpua', 'Malpua', '🥞', 'sweet', 'veg', [380, 5, 50, 18], 'piece:50', 'piece', 'malpua|malpoa', 'GD'),
  r('kalakand', 'Kalakand', '🍬', 'sweet', 'veg', [380, 13, 40, 19], 'piece:30', 'piece', 'kalakand|milk cake|alwar ka mawa', 'D'),
  r('soan_papdi', 'Soan papdi', '🟨', 'sweet', 'veg', [520, 6, 62, 27.5], 'piece:20', 'piece', 'soan papdi|son papdi|patisa|soan papri', 'GD'),
  r('chikki', 'Peanut chikki', '🥜', 'sweet', 'vegan', [510, 14, 55, 26], 'piece:25', 'piece', 'chikki|peanut chikki|gud chikki|groundnut chikki', 'P'),
  r('til_ladoo', 'Til ladoo', '🟤', 'sweet', 'vegan', [480, 11, 50, 26], 'piece:25', 'piece', 'til ladoo|til ke laddu|sesame ladoo|tilgul'),
  r('shakarpara', 'Shakarpara', '🍪', 'sweet', 'veg', [480, 6, 64, 22], 'handful:30', 'handful', 'shakarpara|shakkarpara|shankarpali', 'GD'),
  r('falooda', 'Falooda', '🍨', 'beverage', 'veg', [150, 3.5, 24, 4.5], 'glass:300', 'glass', 'falooda|faluda|royal falooda', 'Dl'),
  r('custard', 'Fruit custard', '🍮', 'sweet', 'veg', [120, 3, 20, 3], 'katori:150', 'katori', 'custard|fruit custard', 'D'),
  r('cornetto', 'Ice cream cone', '🍦', 'sweet', 'veg', [280, 4, 35, 14], 'piece:70', 'piece', 'cornetto|ice cream cone|cone', 'GD'),
  r('choco_bar', 'Chocobar / Magnum', '🍫', 'sweet', 'veg', [300, 4, 30, 18], 'piece:70', 'piece', 'magnum|choco bar|chocobar|ice cream bar', 'D'),

  // ── Drinks ───────────────────────────────────────────────────────────────
  r('filter_coffee', 'Filter coffee', '☕', 'beverage', 'veg', [70, 2.5, 9, 2.6], 'cup:150,glass:150', 'cup', 'filter coffee|south indian coffee|kaapi|degree coffee', 'Dl'),
  r('badam_milk', 'Badam milk', '🥛', 'beverage', 'veg', [110, 4, 14, 4.2], 'glass:250', 'glass', 'badam milk|badam doodh|kesar badam milk', 'DNl'),
  r('haldi_doodh', 'Haldi doodh', '🥛', 'beverage', 'veg', [75, 3.4, 7.5, 3.3], 'glass:250', 'glass', 'haldi doodh|turmeric milk|golden milk|haldi milk', 'Dl'),
  r('thandai', 'Thandai', '🥛', 'beverage', 'veg', [120, 3.5, 16, 5], 'glass:200', 'glass', 'thandai', 'DNl'),
  r('jaljeera', 'Jaljeera', '🥤', 'beverage', 'vegan', [20, 0.2, 5, 0], 'glass:250', 'glass', 'jaljeera|jal jeera|aam panna', 'l'),
  r('sol_kadhi', 'Sol kadhi', '🥤', 'beverage', 'vegan', [60, 0.8, 3, 5], 'glass:200', 'glass', 'sol kadhi|solkadhi|kokum', 'l'),
  r('sugarcane_juice', 'Sugarcane juice', '🥤', 'beverage', 'vegan', [60, 0.2, 15, 0], 'glass:300', 'glass', 'sugarcane juice|ganne ka ras|ganna juice|ganne ka juice', 'l'),
  r('mosambi_juice', 'Mosambi juice', '🍊', 'beverage', 'vegan', [45, 0.5, 10.5, 0.1], 'glass:250', 'glass', 'mosambi juice|sweet lime juice|mosambi', 'l'),
  r('lime_soda', 'Fresh lime soda (sweet)', '🍋', 'beverage', 'vegan', [35, 0, 9, 0], 'glass:300', 'glass', 'lime soda|fresh lime soda|nimbu soda|masala soda', 'l'),
  r('smoothie', 'Banana smoothie', '🥤', 'beverage', 'veg', [90, 3, 16, 1.8], 'glass:300', 'glass', 'smoothie|banana smoothie|fruit smoothie', 'Dl'),
  r('soy_milk', 'Soy milk', '🥛', 'beverage', 'vegan', [45, 3.3, 3, 1.8], 'glass:250', 'glass', 'soy milk|soya milk|sofit', 'Sl'),
  r('almond_milk', 'Almond milk (unsweetened)', '🥛', 'beverage', 'vegan', [15, 0.6, 0.6, 1.1], 'glass:250', 'glass', 'almond milk', 'Nl'),
  r('oat_milk', 'Oat milk', '🥛', 'beverage', 'vegan', [50, 1, 7, 1.5], 'glass:250', 'glass', 'oat milk', 'l'),
  r('spirits', 'Whisky / rum / vodka', '🥃', 'beverage', 'vegan', [231, 0, 0, 0], 'serving:30,glass:60', 'serving', 'whisky|whiskey|rum|vodka|gin|brandy|old monk|peg|spirits|scotch', 'l', 33),
  r('cocktail', 'Cocktail', '🍹', 'beverage', 'vegan', [150, 0, 12, 0], 'glass:200', 'glass', 'cocktail|mojito|margarita|breezer|bacardi breezer', 'l', 14.5),

  // ── Fruits, vegetables, seeds (USDA) ─────────────────────────────────────
  r('pear', 'Pear', '🍐', 'fruit', 'vegan', [57, 0.4, 15, 0.1], 'piece:180', 'piece', 'pear|nashpati|naspati|pears', 'u'),
  r('kiwi', 'Kiwi', '🥝', 'fruit', 'vegan', [61, 1.1, 14.7, 0.5], 'piece:75', 'piece', 'kiwi|kiwifruit|kiwis', 'u'),
  r('plum', 'Plum', '🫐', 'fruit', 'vegan', [46, 0.7, 11.4, 0.3], 'piece:66', 'piece', 'plum|aloo bukhara|plums', 'u'),
  r('peach', 'Peach', '🍑', 'fruit', 'vegan', [39, 0.9, 9.5, 0.3], 'piece:150', 'piece', 'peach|aadu|peaches', 'u'),
  r('cherries', 'Cherries', '🍒', 'fruit', 'vegan', [63, 1.1, 16, 0.2], 'handful:80,cup:140', 'handful', 'cherries|cherry', 'u'),
  r('litchi', 'Litchi', '🍒', 'fruit', 'vegan', [66, 0.8, 16.5, 0.4], 'piece:10,handful:100', 'piece', 'litchi|lychee|lichi|litchis', 'u'),
  r('jamun', 'Jamun', '🫐', 'fruit', 'vegan', [62, 0.7, 15.6, 0.2], 'handful:60,piece:6', 'handful', 'jamun|java plum|black plum|kala jamun fruit', 'u'),
  r('sitaphal', 'Custard apple (sitaphal)', '🍏', 'fruit', 'vegan', [94, 2.1, 23.6, 0.3], 'piece:150', 'piece', 'sitaphal|custard apple|sharifa|seetaphal', 'u'),
  r('jackfruit', 'Jackfruit', '🍈', 'fruit', 'vegan', [95, 1.7, 23, 0.6], 'cup:165,handful:80', 'cup', 'jackfruit|kathal|chakka|jackfruit pieces|phanas', 'u'),
  r('muskmelon', 'Muskmelon', '🍈', 'fruit', 'vegan', [34, 0.8, 8.2, 0.2], 'cup:160,bowl:160', 'cup', 'muskmelon|kharbuja|cantaloupe|kharbooja', 'u'),
  r('amla', 'Amla', '🟢', 'fruit', 'vegan', [44, 0.9, 10, 0.6], 'piece:25', 'piece', 'amla|indian gooseberry|awla|amla juice', 'u'),
  r('avocado', 'Avocado', '🥑', 'fruit', 'vegan', [160, 2, 8.5, 14.7], 'piece:150', 'piece', 'avocado|butter fruit|avocados', 'u'),
  r('dragon_fruit', 'Dragon fruit', '🐉', 'fruit', 'vegan', [60, 1.2, 13, 0.4], 'piece:350', 'piece', 'dragon fruit|pitaya|kamalam'),
  r('blueberries', 'Blueberries', '🫐', 'fruit', 'vegan', [57, 0.7, 14.5, 0.3], 'cup:148,handful:70', 'handful', 'blueberries|blueberry', 'u'),
  r('anjeer', 'Anjeer (dried figs)', '🟤', 'nut', 'vegan', [249, 3.3, 63.9, 0.9], 'piece:8', 'piece', 'anjeer|anjir|dried figs|fig|figs', 'u'),
  r('dried_apricot', 'Dried apricots', '🟠', 'nut', 'vegan', [241, 3.4, 62.6, 0.5], 'piece:7', 'piece', 'dried apricot|khubani|apricots|khumani|apricot', 'u'),
  r('pistachios', 'Pistachios', '🥜', 'nut', 'vegan', [560, 20, 27.5, 45], 'handful:28,piece:0.6', 'handful', 'pista|pistachio|pistachios', 'Nu'),
  r('pumpkin_seeds', 'Pumpkin seeds', '🎃', 'nut', 'vegan', [559, 30, 10.7, 49], 'tbsp:9,handful:28', 'tbsp', 'pumpkin seeds|kaddu ke beej|pepitas', 'u'),
  r('sunflower_seeds', 'Sunflower seeds', '🌻', 'nut', 'vegan', [584, 20.8, 20, 51.5], 'tbsp:9,handful:28', 'tbsp', 'sunflower seeds', 'u'),
  r('sesame_seeds', 'Sesame seeds (til)', '⚪', 'nut', 'vegan', [573, 17.7, 23.4, 49.7], 'tbsp:9,tsp:3', 'tbsp', 'til|sesame|sesame seeds|white til|black til', 'u'),
  r('coconut', 'Coconut (fresh)', '🥥', 'nut', 'vegan', [354, 3.3, 15.2, 33.5], 'handful:30,cup:80,tbsp:7', 'handful', 'coconut|fresh coconut|nariyal|grated coconut|coconut pieces', 'u'),
  r('onion', 'Onion (raw)', '🧅', 'raw_veg', 'vegan', [40, 1.1, 9.3, 0.1], 'piece:110', 'piece', 'onion|pyaz|pyaaz|kanda|onions|onion salad', 'uj'),
  r('beetroot', 'Beetroot', '🟣', 'raw_veg', 'vegan', [43, 1.6, 9.6, 0.2], 'piece:80', 'piece', 'beetroot|chukandar|beet', 'uj'),
  r('spinach_raw', 'Spinach (raw)', '🥬', 'raw_veg', 'vegan', [23, 2.9, 3.6, 0.4], 'cup:30,bowl:100', 'cup', 'spinach|raw spinach|baby spinach', 'u'),
  r('capsicum', 'Capsicum', '🫑', 'raw_veg', 'vegan', [20, 0.9, 4.6, 0.2], 'piece:120', 'piece', 'capsicum|bell pepper|shimla mirch', 'u'),
  r('green_peas', 'Green peas', '🫛', 'raw_veg', 'vegan', [81, 5.4, 14.5, 0.4], 'cup:145,katori:100', 'katori', 'peas|green peas|matar|hara matar', 'u'),
  r('mooli', 'Mooli (radish)', '🥕', 'raw_veg', 'vegan', [16, 0.7, 3.4, 0.1], 'piece:100', 'piece', 'mooli|radish|raw mooli', 'uj'),

  // ── Supplements ──────────────────────────────────────────────────────────
  r('protein_bar', 'Protein bar', '🍫', 'supplement', 'veg', [400, 20, 42, 16], 'piece:60', 'piece', 'protein bar|yoga bar|yogabar|ritebite|max protein bar|whole truth bar|super you bar', 'DNP'),
  r('mass_gainer', 'Mass gainer', '🥤', 'supplement', 'veg', [380, 15, 75, 2.5], 'scoop:75', 'scoop', 'mass gainer|weight gainer|serious mass|muscleblaze mass gainer', 'D'),
  r('plant_protein', 'Plant protein powder', '🌱', 'supplement', 'vegan', [380, 70, 10, 6], 'scoop:33', 'scoop', 'plant protein|vegan protein|pea protein', 'S'),
];

// prettier-ignore
const BRANDS: FoodDef[] = [
  // ── Biscuits ──────────────────────────────────────────────────────────────
  r('parle_g', 'Parle-G', '🍪', 'snack', 'veg', [454, 6.9, 77, 12.5], 'piece:6,serving:56', 'piece', 'parle g|parleg|parle glucose|glucose biscuit|tiger biscuit|britannia tiger', 'GD'),
  r('marie_gold', 'Britannia Marie Gold', '🍪', 'snack', 'veg', [440, 8, 76, 11], 'piece:6', 'piece', 'marie gold|marie biscuit|britannia marie|marie', 'GD'),
  r('good_day', 'Britannia Good Day', '🍪', 'snack', 'veg', [500, 6.5, 64, 24], 'piece:12', 'piece', 'good day|goodday|good day cashew|good day butter|good day biscuit', 'GDN'),
  r('bourbon', 'Britannia Bourbon', '🍪', 'snack', 'veg', [480, 5.5, 70, 20], 'piece:12', 'piece', 'bourbon|bourbon biscuit|britannia bourbon', 'GD'),
  r('hide_and_seek', 'Parle Hide & Seek', '🍪', 'snack', 'veg', [490, 6, 66, 22.5], 'piece:10', 'piece', 'hide and seek|hide & seek|hide n seek|hide seek', 'GD'),
  r('monaco', 'Parle Monaco', '🍘', 'snack', 'vegan', [500, 8, 62, 24], 'piece:3', 'piece', 'monaco|monaco biscuit', 'G'),
  r('krackjack', 'Parle Krackjack', '🍘', 'snack', 'vegan', [490, 7, 66, 22], 'piece:5', 'piece', 'krackjack|krack jack', 'G'),
  r('fifty_fifty', 'Britannia 50-50', '🍘', 'snack', 'vegan', [490, 7.5, 64, 23], 'piece:6', 'piece', '50 50|fifty fifty|50-50 biscuit', 'G'),
  r('digestive', 'Digestive biscuit', '🍪', 'snack', 'veg', [475, 7.5, 65, 20.5], 'piece:13', 'piece', 'digestive|digestive biscuit|nutrichoice|nutri choice|britannia digestive|mcvities|mcvities digestive|marie light', 'GD'),
  r('dark_fantasy', 'Sunfeast Dark Fantasy', '🍪', 'snack', 'veg', [500, 5.5, 64, 25], 'piece:12.5', 'piece', 'dark fantasy|choco fills|dark fantasy choco fills', 'GD'),
  r('oreo', 'Oreo', '🍪', 'snack', 'vegan', [480, 5, 70, 20], 'piece:11', 'piece', 'oreo|oreos|oreo biscuit', 'GS'),
  r('jim_jam', 'Britannia Jim Jam', '🍪', 'snack', 'veg', [470, 5.5, 72, 18], 'piece:11', 'piece', 'jim jam|jimjam|jam biscuit|treat biscuit', 'GD'),
  r('milk_bikis', 'Britannia Milk Bikis', '🍪', 'snack', 'veg', [460, 8, 72, 15.5], 'piece:7', 'piece', 'milk bikis|milk biscuit|milkbikis', 'GD'),
  r('little_hearts', 'Britannia Little Hearts', '🍪', 'snack', 'vegan', [510, 6, 64, 26], 'handful:25,serving:35', 'serving', 'little hearts', 'G'),
  r('moms_magic', "Sunfeast Mom's Magic", '🍪', 'snack', 'veg', [500, 6.5, 64, 24.5], 'piece:10', 'piece', 'moms magic|mom s magic|sunfeast moms magic|unibic cookies|cookies cashew', 'GDN'),
  r('nice_time', 'Britannia Nice Time', '🍪', 'snack', 'vegan', [490, 6, 70, 21], 'piece:8', 'piece', 'nice time|nice biscuit|coconut biscuit', 'G'),
  r('fruit_cake', 'Fruit cake (packaged)', '🍰', 'sweet', 'egg', [380, 5.5, 55, 15.5], 'slice:30,piece:60', 'slice', 'britannia cake|fruit cake|britannia fruit cake|plum cake|cake slice', 'GDE'),

  // ── Chips & namkeen ───────────────────────────────────────────────────────
  r('lays_classic', "Lay's Classic Salted", '🥔', 'snack', 'vegan', [545, 6.5, 52, 34.5], 'serving:25', 'serving', 'lays|lay s|lays classic|lays salted|potato chips|wafers|yellow lays', 'j'),
  r('lays_magic_masala', "Lay's Magic Masala", '🥔', 'snack', 'vegan', [545, 6.5, 53, 34], 'serving:25', 'serving', 'magic masala|lays magic masala|blue lays|lays masala', 'j'),
  r('uncle_chips', 'Uncle Chipps', '🥔', 'snack', 'vegan', [550, 6.5, 52, 35], 'serving:28', 'serving', 'uncle chips|uncle chipps', 'j'),
  r('balaji_wafers', 'Balaji wafers', '🥔', 'snack', 'vegan', [550, 6, 52, 35.5], 'serving:25', 'serving', 'balaji|balaji wafers|balaji chips', 'j'),
  r('pringles', 'Pringles', '🥔', 'snack', 'vegan', [530, 4.5, 52, 33], 'serving:30', 'serving', 'pringles', 'j'),
  r('kurkure', 'Kurkure', '🌽', 'snack', 'vegan', [555, 5.5, 55, 35], 'serving:30', 'serving', 'kurkure|kurkure masala munch|kurkure solid masti'),
  r('bingo_mad_angles', 'Bingo Mad Angles', '🔺', 'snack', 'vegan', [520, 6.5, 60, 28], 'serving:30', 'serving', 'mad angles|bingo mad angles|bingo|bingo tedhe medhe|tedhe medhe', 'G'),
  r('doritos', 'Nachos chips', '🔺', 'snack', 'veg', [500, 7, 60, 25], 'serving:30', 'serving', 'doritos|nachos|nachos chips|nacho chips|cornitos|tortilla chips', 'D'),
  r('too_yumm', 'Too Yumm multigrain chips', '🥨', 'snack', 'vegan', [470, 7, 66, 19], 'serving:28', 'serving', 'too yumm|tooyumm|multigrain chips|baked chips'),
  r('act_ii_popcorn', 'Act II butter popcorn', '🍿', 'snack', 'veg', [500, 8, 58, 26], 'serving:35', 'serving', 'act ii|act 2|act ii popcorn|act 2 popcorn|butter popcorn|microwave popcorn', 'D'),
  r('aloo_bhujia', "Haldiram's Aloo Bhujia", '🥨', 'snack', 'vegan', [580, 10, 40, 42], 'handful:30,serving:40', 'handful', 'aloo bhujia|haldiram bhujia|haldirams aloo bhujia|haldiram aloo bhujia|bhujia', 'j'),
  r('bhujia_sev', 'Bikaneri bhujia sev', '🥨', 'snack', 'vegan', [590, 12.5, 39, 42.5], 'handful:30', 'handful', 'bikaneri bhujia|bhujia sev|bikaji|bikaji bhujia|haldiram bhujia sev'),
  r('navratan_mix', 'Navratan mix', '🥨', 'snack', 'vegan', [560, 14, 42, 37], 'handful:30', 'handful', 'navratan mix|navrattan|haldiram navratan|navratan|chivda|chiwda|mixture|kerala mixture', 'NP'),
  r('khatta_meetha', 'Khatta meetha', '🥨', 'snack', 'vegan', [530, 10, 52, 31], 'handful:30', 'handful', 'khatta meetha|khatta mitha|haldiram khatta meetha', 'P'),

  // ── Chocolates & candy ────────────────────────────────────────────────────
  r('dairy_milk', 'Cadbury Dairy Milk', '🍫', 'sweet', 'veg', [534, 7.5, 57, 30], 'piece:13,serving:50', 'piece', 'dairy milk|cadbury|cadbury dairy milk|dairymilk|milk chocolate', 'D'),
  r('dairy_milk_silk', 'Cadbury Dairy Milk Silk', '🍫', 'sweet', 'veg', [540, 7.5, 56, 31], 'piece:60', 'piece', 'silk|dairy milk silk|cadbury silk|silk chocolate', 'D'),
  r('five_star', 'Cadbury 5 Star', '🍫', 'sweet', 'veg', [460, 3.5, 68, 19], 'piece:22', 'piece', '5 star|five star|5star', 'D'),
  r('perk', 'Cadbury Perk', '🍫', 'sweet', 'veg', [510, 6, 64, 25.5], 'piece:13', 'piece', 'perk|perk chocolate', 'GD'),
  r('kitkat', 'KitKat', '🍫', 'sweet', 'veg', [518, 6.5, 62, 27], 'piece:18', 'piece', 'kitkat|kit kat', 'GD'),
  r('munch', 'Nestle Munch', '🍫', 'sweet', 'veg', [500, 5, 66, 24], 'piece:10', 'piece', 'munch|nestle munch', 'GD'),
  r('gems', 'Cadbury Gems', '🍬', 'sweet', 'veg', [470, 4.5, 70, 19], 'serving:18', 'serving', 'gems|cadbury gems|gems chocolate', 'D'),
  r('snickers', 'Snickers', '🍫', 'sweet', 'veg', [488, 8.5, 58, 24], 'piece:50', 'piece', 'snickers', 'DP'),
  r('bournville', 'Cadbury Bournville', '🍫', 'sweet', 'veg', [520, 6, 50, 32], 'piece:40', 'piece', 'bournville', 'D'),
  r('milkybar', 'Nestle Milkybar', '🍫', 'sweet', 'veg', [545, 8, 57, 32], 'piece:12.5', 'piece', 'milkybar|milky bar|white chocolate', 'D'),
  r('ferrero_rocher', 'Ferrero Rocher', '🍫', 'sweet', 'veg', [600, 8, 45, 43], 'piece:12.5', 'piece', 'ferrero|ferrero rocher', 'GDN'),
  r('nutella', 'Nutella', '🫙', 'sweet', 'veg', [540, 6.3, 57.5, 31], 'tbsp:19,tsp:6', 'tbsp', 'nutella|hazelnut spread|chocolate spread', 'DN'),
  r('eclairs', 'Toffee (Eclairs)', '🍬', 'sweet', 'veg', [440, 2.5, 72, 15.5], 'piece:4.5', 'piece', 'eclairs|choclairs|chocolate eclairs|toffee|toffees|alpenliebe|kopiko', 'D'),

  // ── Packaged drinks ───────────────────────────────────────────────────────
  r('coca_cola', 'Coca-Cola', '🥤', 'beverage', 'vegan', [44, 0, 11, 0], 'piece:300,glass:250', 'piece', 'coca cola|cocacola|coca-cola|coke can|campa cola|campa|bovonto', 'l'),
  r('thums_up', 'Thums Up', '🥤', 'beverage', 'vegan', [42, 0, 10.4, 0], 'piece:300,glass:250', 'piece', 'thums up|thumsup|thumbs up', 'l'),
  r('pepsi', 'Pepsi', '🥤', 'beverage', 'vegan', [43, 0, 10.8, 0], 'piece:300,glass:250', 'piece', 'pepsi|pepsi can', 'l'),
  r('sprite', 'Sprite / 7UP', '🥤', 'beverage', 'vegan', [41, 0, 10.2, 0], 'piece:300,glass:250', 'piece', 'sprite|7up|7 up|seven up|limca|mountain dew', 'l'),
  r('fanta', 'Fanta / Mirinda', '🥤', 'beverage', 'vegan', [48, 0, 12, 0], 'piece:300,glass:250', 'piece', 'fanta|mirinda|appy fizz|orange soda', 'l'),
  r('diet_coke', 'Diet Coke / Coke Zero', '🥤', 'beverage', 'vegan', [1, 0, 0.1, 0], 'piece:300,glass:250', 'piece', 'diet coke|coke zero|pepsi black|diet soda|zero sugar soda|thums up zero', 'l'),
  r('maaza', 'Maaza / Frooti', '🥭', 'beverage', 'vegan', [62, 0.1, 15.4, 0], 'piece:250,glass:250', 'glass', 'maaza|frooti|mango drink|mango frooti|slice mango|mango juice', 'l'),
  r('packaged_juice', 'Packaged fruit juice', '🧃', 'beverage', 'vegan', [55, 0.2, 13.5, 0], 'piece:200,glass:200', 'glass', 'real juice|real fruit juice|tropicana|packaged juice|tetra pack juice|b natural|paper boat|apple juice|mixed fruit juice', 'l'),
  r('energy_drink', 'Energy drink', '⚡', 'beverage', 'vegan', [46, 0, 11, 0], 'piece:250', 'piece', 'red bull|energy drink|monster|sting|monster energy|hell energy', 'l'),
  r('glucon_d', 'Glucon-D (made up)', '🥤', 'beverage', 'vegan', [48, 0, 12, 0], 'glass:200', 'glass', 'glucon d|glucon-d|glucose drink|tang|rasna|electral', 'l'),
  r('malt_drink', 'Bournvita / Horlicks in milk', '🥛', 'beverage', 'veg', [94, 3.8, 14, 2.5], 'glass:220,cup:150', 'glass', 'bournvita|bournvita milk|horlicks|horlicks milk|boost|complan|milo|pediasure', 'GDl'),
  r('malt_powder', 'Malt drink powder', '🥄', 'supplement', 'veg', [385, 7, 82, 3], 'tbsp:10,tsp:4,scoop:20', 'tbsp', 'bournvita powder|horlicks powder|malt powder|protinex|ensure powder', 'GD'),
  r('amul_kool', 'Flavoured milk (Amul Kool)', '🥛', 'beverage', 'veg', [90, 3, 13, 3], 'piece:180,glass:200', 'piece', 'amul kool|kool cafe|flavoured milk|flavored milk|hersheys milkshake|cavins milkshake|kool koko', 'Dl'),
  r('protein_milk', 'High-protein milk drink', '🥛', 'supplement', 'veg', [75, 7.5, 6.5, 2], 'piece:200,glass:200', 'piece', 'amul protein|amul high protein|protein lassi|protein buttermilk|protein milkshake|milky mist protein', 'Dl'),
  r('instant_soup', 'Instant soup (made up)', '🍲', 'beverage', 'veg', [40, 0.8, 7, 1], 'bowl:200', 'bowl', 'knorr soup|knorr tomato soup|packet soup|instant soup|maggi soup|cup a soup', 'GDl'),

  // ── Ready-to-eat & frozen ─────────────────────────────────────────────────
  r('masala_oats', 'Masala oats (pack)', '🥣', 'breakfast', 'vegan', [400, 11, 62, 11], 'piece:40', 'piece', 'masala oats|saffola masala oats|saffola oats masala|oats masala', 'G'),
  r('chocos', "Kellogg's Chocos", '🥣', 'breakfast', 'veg', [390, 7.5, 80, 4], 'bowl:30', 'bowl', 'chocos|kelloggs chocos|chocolate cereal|choco flakes', 'GD'),
  r('ready_dal_makhani', 'Ready-to-eat dal makhani', '🥫', 'dal', 'veg', [130, 4.5, 11, 7.5], 'serving:300', 'serving', 'mtr dal makhani|ready to eat dal makhani|haldiram dal makhani|ready to eat', 'D'),
  r('mccain_smiles', 'McCain Smiles', '🙂', 'snack', 'vegan', [220, 2.5, 28, 11], 'piece:12', 'piece', 'smiles|mccain smiles|potato smileys|aloo tikki frozen', 'j'),
  r('frozen_paratha', 'Frozen paratha', '🫓', 'bread', 'veg', [320, 6.5, 42, 14], 'piece:80', 'piece', 'frozen paratha|haldiram paratha|kawan paratha|ready paratha', 'GD'),
];

// prettier-ignore
const REGIONAL: FoodDef[] = [
  // ── Breads, dosas, breakfasts ─────────────────────────────────────────────
  r('bhakri', 'Bhakri', '🫓', 'bread', 'vegan', [330, 9, 62, 5], 'piece:60', 'piece', 'bhakri|bhakhri|wheat bhakri|rice bhakri'),
  r('akki_roti', 'Akki roti', '🫓', 'bread', 'vegan', [250, 4.5, 42, 7], 'piece:70', 'piece', 'akki roti|rice roti|rice rotti|ukkarisheng'),
  r('ragi_mudde', 'Ragi mudde', '🟤', 'rice', 'vegan', [110, 2.5, 24, 0.5], 'piece:150', 'piece', 'ragi mudde|ragi ball|ragi sangati|ragi kali'),
  r('sheermal', 'Sheermal', '🫓', 'bread', 'veg', [360, 8.5, 52, 13], 'piece:80', 'piece', 'sheermal|bakarkhani|taftan', 'GDE'),
  r('pyaaz_paratha', 'Pyaaz paratha', '🫓', 'bread', 'vegan', [250, 5.5, 34, 10], 'piece:110', 'piece', 'pyaaz paratha|onion paratha|pyaz paratha', 'Goj'),
  r('paneer_paratha_cheese', 'Cheese paratha', '🫓', 'bread', 'veg', [300, 11, 32, 14], 'piece:120', 'piece', 'cheese paratha|cheese chilli paratha', 'GDo'),
  r('palak_paratha', 'Palak paratha', '🫓', 'bread', 'vegan', [250, 6.5, 36, 9], 'piece:80', 'piece', 'palak paratha|spinach paratha', 'Go'),
  r('keema_paratha', 'Keema paratha', '🫓', 'bread', 'nonveg', [270, 12, 28, 12], 'piece:140', 'piece', 'keema paratha|qeema paratha', 'Go'),
  r('besan_chilla', 'Besan chilla', '🥞', 'breakfast', 'vegan', [200, 9, 22, 8.5], 'piece:70', 'piece', 'besan chilla|chilla|cheela|besan cheela|pudla|tomato omelette', 'o'),
  r('moong_chilla', 'Moong dal chilla', '🥞', 'breakfast', 'vegan', [170, 10, 22, 4.5], 'piece:80', 'piece', 'moong chilla|moong dal chilla|moong cheela|moong dal cheela'),
  r('paneer_chilla', 'Paneer chilla', '🥞', 'breakfast', 'veg', [220, 12, 18, 11], 'piece:100', 'piece', 'paneer chilla|paneer cheela|stuffed chilla', 'D'),
  r('ghee_roast_dosa', 'Ghee roast dosa', '🥞', 'breakfast', 'veg', [260, 4.5, 36, 11], 'piece:100', 'piece', 'ghee roast|ghee roast dosa|paper dosa|ghee dosa|paper roast', 'D'),
  r('paneer_dosa', 'Paneer / cheese dosa', '🥞', 'breakfast', 'veg', [230, 8, 28, 10], 'piece:150', 'piece', 'paneer dosa|cheese dosa|cheese masala dosa|schezwan dosa', 'Do'),
  r('ragi_dosa', 'Ragi dosa', '🥞', 'breakfast', 'vegan', [180, 4, 30, 5], 'piece:80', 'piece', 'ragi dosa|nachni dosa|millet dosa|oats dosa'),
  r('egg_dosa', 'Egg dosa', '🥞', 'breakfast', 'egg', [200, 7.5, 24, 8.5], 'piece:120', 'piece', 'egg dosa|mutta dosa|anda dosa', 'E'),
  r('paniyaram', 'Kuzhi paniyaram', '🟡', 'breakfast', 'vegan', [210, 4.5, 30, 8], 'piece:20', 'piece', 'paniyaram|kuzhi paniyaram|paddu|appe|guliyappa', 'o'),
  r('bonda', 'Bonda', '🟡', 'snack', 'vegan', [260, 4, 30, 14], 'piece:50', 'piece', 'bonda|aloo bonda|batata vada|mysore bonda|goli baje', 'Goj'),
  r('masala_vada', 'Masala vada', '🧆', 'snack', 'vegan', [300, 12, 30, 15], 'piece:35', 'piece', 'masala vada|dal vada|parippu vada|chana dal vada|ambode', 'o'),
  r('veg_cutlet', 'Veg cutlet', '🥔', 'snack', 'vegan', [220, 4, 28, 10.5], 'piece:60', 'piece', 'cutlet|veg cutlet|vegetable cutlet|poha cutlet', 'Goj'),
  r('hara_bhara_kebab', 'Hara bhara kebab', '🟢', 'snack', 'vegan', [200, 5, 24, 9.5], 'piece:40', 'piece', 'hara bhara kebab|hara bhara kabab|veg kebab', 'oj'),
  r('dahi_kebab', 'Dahi ke kebab', '🟡', 'snack', 'veg', [260, 7, 20, 17], 'piece:40', 'piece', 'dahi ke kebab|dahi kebab|dahi kabab', 'Do'),
  r('bread_upma', 'Bread upma', '🍞', 'breakfast', 'vegan', [200, 5.5, 30, 6.5], 'bowl:150,plate:150', 'bowl', 'bread upma|bread poha|bread masala', 'Goj'),
  r('kothu_parotta', 'Kothu parotta', '🍛', 'fast_food', 'egg', [230, 8, 26, 10.5], 'plate:300', 'plate', 'kothu parotta|kothu|chilli parotta|egg kothu parotta', 'GEo'),
  r('ghee_rice', 'Ghee rice', '🍚', 'rice', 'veg', [190, 3, 30, 6.5], 'plate:250,bowl:200', 'plate', 'ghee rice|neichoru|nei choru', 'D'),

  // ── Rice & pulao ──────────────────────────────────────────────────────────
  r('kashmiri_pulao', 'Kashmiri pulao', '🍚', 'rice', 'veg', [180, 3.5, 30, 5.5], 'plate:250,bowl:200', 'plate', 'kashmiri pulao|kashmiri pulav|fruit pulao', 'DN'),
  r('chicken_pulao', 'Chicken pulao', '🍗', 'rice', 'nonveg', [170, 8.5, 22, 5.5], 'plate:350', 'plate', 'chicken pulao|chicken pulav|yakhni pulao|chicken yakhni pulao', 'o'),
  r('mutton_pulao', 'Mutton pulao', '🍖', 'rice', 'nonveg', [185, 8.5, 22, 7], 'plate:350', 'plate', 'mutton pulao|mutton pulav|mutton yakhni pulao', 'o'),
  r('masala_khichdi', 'Masala khichdi', '🍲', 'rice', 'vegan', [130, 4.5, 20, 3.5], 'bowl:250,plate:300', 'bowl', 'masala khichdi|vegetable khichdi|veg khichdi|bajra khichdi', 'o'),
  r('veg_fried_rice_schezwan', 'Veg fried rice (restaurant)', '🍛', 'rice', 'vegan', [175, 3.5, 28, 5.5], 'plate:300', 'plate', 'restaurant fried rice|veg hakka rice|burnt garlic rice', 'So'),

  // ── Dals & South Indian curries ───────────────────────────────────────────
  r('panchmel_dal', 'Panchmel dal', '🥣', 'dal', 'veg', [120, 6.5, 15, 4], 'katori:150,bowl:250', 'katori', 'panchmel dal|panchratna dal|mixed dal', 'D'),
  r('dal_palak', 'Dal palak', '🥣', 'dal', 'vegan', [100, 5.5, 12, 3.5], 'katori:150,bowl:250', 'katori', 'dal palak|palak dal|spinach dal|keerai kootu|methi dal'),
  r('amti', 'Amti', '🥣', 'dal', 'vegan', [100, 5, 14, 2.8], 'katori:150,bowl:250', 'katori', 'amti|katachi amti|maharashtrian dal|gujarati dal|khatti meethi dal'),
  r('cholar_dal', 'Cholar dal', '🥣', 'dal', 'veg', [150, 7, 18, 5.5], 'katori:150', 'katori', 'cholar dal|bengali chana dal', 'D'),
  r('kootu', 'Kootu', '🥣', 'dal', 'vegan', [90, 4, 10, 3.8], 'katori:150', 'katori', 'kootu|kootu curry|poricha kootu'),
  r('mor_kuzhambu', 'Mor kuzhambu', '🥣', 'curry', 'veg', [70, 2.5, 5, 4.5], 'katori:150', 'katori', 'mor kuzhambu|majjige huli|moru curry|pulissery', 'D'),
  r('vatha_kuzhambu', 'Vatha kuzhambu', '🥣', 'curry', 'vegan', [110, 2, 10, 7], 'katori:100', 'katori', 'vatha kuzhambu|kara kuzhambu|puli kuzhambu|kuzhambu', 'o'),
  r('olan', 'Olan', '🥥', 'veg', 'vegan', [80, 2, 6, 5.5], 'katori:150', 'katori', 'olan|erissery|kalan'),
  r('raw_banana_fry', 'Raw banana fry', '🍌', 'veg', 'vegan', [160, 1.5, 22, 7.5], 'katori:100', 'katori', 'raw banana fry|vazhakkai fry|kela sabzi|plantain fry|raw banana sabzi', 'o'),
  r('drumstick_curry', 'Drumstick curry', '🥘', 'veg', 'vegan', [90, 2.5, 8, 5.5], 'katori:150', 'katori', 'drumstick|drumstick curry|drumstick sambar|shevga|murungakkai', 'o'),
  r('kathal_sabzi', 'Kathal sabzi', '🥘', 'veg', 'vegan', [150, 2.5, 18, 7.5], 'katori:150', 'katori', 'kathal sabzi|kathal|jackfruit curry|raw jackfruit sabzi', 'o'),

  // ── More vegetarian mains ─────────────────────────────────────────────────
  r('paneer_tikka_masala', 'Paneer tikka masala', '🧀', 'curry', 'veg', [230, 10, 9, 17.5], 'katori:150', 'katori', 'paneer tikka masala|paneer lababdar|paneer pasanda|paneer handi', 'Do'),
  r('lauki_kofta', 'Lauki kofta', '🥘', 'curry', 'vegan', [150, 4, 12, 9.5], 'katori:150', 'katori', 'lauki kofta|kofta curry|veg kofta|dudhi kofta', 'o'),
  r('gobi_matar', 'Gobi matar', '🥦', 'veg', 'vegan', [100, 3.5, 10, 5], 'katori:150', 'katori', 'gobi matar|matar gobi|aloo gobi matar', 'o'),
  r('aloo_baingan', 'Aloo baingan', '🍆', 'veg', 'vegan', [110, 2, 12, 6], 'katori:150', 'katori', 'aloo baingan|baingan aloo|bagara baingan|baingan masala|bharli vangi', 'oj'),
  r('corn_palak', 'Palak corn', '🌽', 'curry', 'veg', [130, 4, 12, 7.5], 'katori:150', 'katori', 'palak corn|corn palak|corn methi malai', 'Do'),
  r('soya_chaap', 'Soya chaap', '🍢', 'curry', 'vegan', [200, 15, 14, 9.5], 'piece:40,plate:200', 'piece', 'soya chaap|soy chaap|chaap|tandoori chaap|chaap masala', 'GSo'),
  r('malai_chaap', 'Malai chaap', '🍢', 'curry', 'veg', [250, 13, 13, 16], 'piece:40,plate:200', 'piece', 'malai chaap|afghani chaap|cream chaap', 'GDSo'),
  r('mushroom_tikka', 'Mushroom tikka', '🍄', 'veg', 'veg', [110, 4, 6, 8], 'piece:20,plate:200', 'plate', 'mushroom tikka|tandoori mushroom', 'Dj'),
  r('tandoori_aloo', 'Tandoori aloo', '🥔', 'veg', 'veg', [140, 2.5, 18, 6.5], 'piece:40,plate:200', 'plate', 'tandoori aloo|bharwan aloo|stuffed potato', 'Dj'),
  r('chana_chaat', 'Chana chaat', '🥗', 'snack', 'vegan', [140, 7, 20, 3.5], 'bowl:150', 'bowl', 'chana chaat|chickpea chaat|chana salad|chole chaat', 'j'),
  r('sprouts_chaat', 'Sprouts chaat', '🥗', 'snack', 'vegan', [100, 6.5, 15, 1.5], 'bowl:150', 'bowl', 'sprouts chaat|moong chaat|sprouts salad|sprout salad', 'j'),
  r('fruit_chaat', 'Fruit chaat', '🍉', 'fruit', 'vegan', [65, 0.8, 16, 0.3], 'bowl:200', 'bowl', 'fruit chaat|fruit salad with chaat masala'),
  r('corn_chaat', 'Masala corn', '🌽', 'snack', 'veg', [130, 3.5, 20, 4.5], 'cup:150', 'cup', 'masala corn|corn chaat|butter corn|american corn cup', 'D'),

  // ── More non-veg ──────────────────────────────────────────────────────────
  r('chicken_handi', 'Chicken handi', '🍗', 'nonveg', 'nonveg', [190, 14, 5, 12.5], 'katori:150', 'katori', 'chicken handi|chicken do pyaza|chicken lababdar|chicken kolhapuri', 'Do'),
  r('saag_chicken', 'Saag chicken', '🍗', 'nonveg', 'nonveg', [150, 14, 4, 8.5], 'katori:150', 'katori', 'saag chicken|palak chicken|chicken saagwala|methi chicken', 'o'),
  r('chicken_stew', 'Kerala chicken stew', '🍲', 'nonveg', 'nonveg', [130, 10, 5, 8], 'bowl:250', 'bowl', 'chicken stew|kerala stew|ishtu|mutton stew'),
  r('chicken_xacuti', 'Chicken xacuti', '🍗', 'nonveg', 'nonveg', [200, 14, 6, 13.5], 'katori:150', 'katori', 'xacuti|chicken xacuti|cafreal|chicken cafreal', 'o'),
  r('mutton_korma', 'Mutton korma', '🍖', 'nonveg', 'nonveg', [220, 14, 5, 16], 'katori:150', 'katori', 'mutton korma|mutton masala|bhuna gosht|mutton bhuna', 'DNo'),
  r('kosha_mangsho', 'Kosha mangsho', '🍖', 'nonveg', 'nonveg', [230, 15, 5, 17], 'katori:150', 'katori', 'kosha mangsho|laal maas|mutton sukka|mutton fry', 'o'),
  r('goan_fish_curry', 'Goan fish curry', '🐟', 'nonveg', 'nonveg', [130, 11, 4, 8], 'katori:150', 'katori', 'goan fish curry|fish moilee|kerala fish curry|meen moilee|fish molee', 'Fo'),
  r('amritsari_fish', 'Amritsari fish', '🐟', 'nonveg', 'nonveg', [240, 17, 12, 13.5], 'piece:50,plate:200', 'plate', 'amritsari fish|fish pakora|fish fingers|fish tikka', 'Fo'),
  r('tandoori_prawns', 'Tandoori prawns', '🍤', 'nonveg', 'nonveg', [140, 20, 3, 5], 'plate:150', 'plate', 'tandoori prawns|prawn tikka|grilled prawns|garlic prawns', 'Hu'),
  r('beef_fry', 'Beef fry (Kerala)', '🥩', 'nonveg', 'nonveg', [250, 22, 5, 15.5], 'katori:100', 'katori', 'beef fry|beef ularthiyathu|beef roast|beef curry', 'o'),
  r('pork_curry', 'Pork curry', '🥩', 'nonveg', 'nonveg', [250, 15, 4, 19.5], 'katori:150', 'katori', 'pork curry|pork vindaloo|vindaloo|pork sorpotel|pork fry|pandi curry', 'o'),
  r('egg_masala', 'Egg masala fry', '🥚', 'egg', 'egg', [170, 10, 5, 12], 'katori:150,piece:60', 'katori', 'egg masala|egg roast|mutta roast|egg fry masala|anda masala', 'Eo'),

  // ── More sweets ───────────────────────────────────────────────────────────
  r('rava_ladoo', 'Rava ladoo', '🟡', 'sweet', 'veg', [430, 6, 58, 19.5], 'piece:30', 'piece', 'rava ladoo|rava laddu|sooji ladoo|suji ladoo', 'GDN'),
  r('coconut_ladoo', 'Coconut ladoo', '🥥', 'sweet', 'veg', [420, 5, 52, 22], 'piece:25', 'piece', 'coconut ladoo|nariyal ladoo|coconut barfi|nariyal barfi', 'D'),
  r('dry_fruit_ladoo', 'Dry fruit ladoo', '🟤', 'sweet', 'vegan', [430, 9, 55, 20], 'piece:30', 'piece', 'dry fruit ladoo|dates ladoo|khajur ladoo|dink ladoo|gond ladoo|methi ladoo', 'N'),
  r('balushahi', 'Balushahi', '🍩', 'sweet', 'veg', [450, 4, 55, 24], 'piece:40', 'piece', 'balushahi|badusha|makhan bada', 'GD'),
  r('ghevar', 'Ghevar', '🍯', 'sweet', 'veg', [460, 4, 52, 26], 'piece:80', 'piece', 'ghevar|malai ghevar', 'GD'),
  r('petha', 'Petha', '🟩', 'sweet', 'vegan', [300, 0.4, 75, 0.1], 'piece:30', 'piece', 'petha|agra petha|angoori petha'),
  r('chhena_poda', 'Chhena poda / cham cham', '🍰', 'sweet', 'veg', [280, 9, 40, 9], 'piece:50', 'piece', 'chhena poda|cham cham|chamcham|rasabali|chhena jalebi', 'D'),
  r('shahi_tukda', 'Shahi tukda / double ka meetha', '🍞', 'sweet', 'veg', [330, 7, 40, 16], 'piece:80', 'piece', 'shahi tukda|double ka meetha|shahi tukra|bread halwa', 'GDN'),
  r('qubani_ka_meetha', 'Qubani ka meetha', '🍑', 'sweet', 'vegan', [250, 2, 60, 0.5], 'katori:100', 'katori', 'qubani ka meetha|khubani ka meetha|apricot dessert'),
  r('gujiya', 'Gujiya / karanji', '🥟', 'sweet', 'veg', [440, 6, 50, 24], 'piece:40', 'piece', 'gujiya|karanji|gujia|ghughra|kajjikayalu|nevri', 'GDN'),
  r('nankhatai', 'Nankhatai', '🍪', 'sweet', 'veg', [510, 6.5, 58, 28], 'piece:15', 'piece', 'nankhatai|nan khatai', 'GD'),
  r('badam_halwa', 'Badam halwa', '🍯', 'sweet', 'veg', [500, 10, 45, 31], 'katori:100', 'katori', 'badam halwa|badam sheera|lauki halwa|dudhi halwa', 'DN'),
  r('unniyappam', 'Unniyappam', '🟤', 'sweet', 'vegan', [330, 3.5, 52, 12.5], 'piece:25', 'piece', 'unniyappam|unni appam|neyyappam|adhirasam|anarsa', 'o'),
  r('kesari_bath', 'Kesari bath', '🟠', 'sweet', 'veg', [310, 3.5, 45, 13], 'katori:100', 'katori', 'kesari bath|rava kesari|pineapple sheera', 'GDN'),

  // ── More drinks ───────────────────────────────────────────────────────────
  r('kahwa', 'Kahwa', '🍵', 'beverage', 'vegan', [25, 0.3, 5.5, 0.3], 'cup:150', 'cup', 'kahwa|kehwa|kashmiri kahwa', 'l'),
  r('noon_chai', 'Noon chai', '🍵', 'beverage', 'veg', [55, 2.5, 4, 3.2], 'cup:150', 'cup', 'noon chai|pink tea|sheer chai|kashmiri chai|butter tea', 'Dl'),
  r('ginger_lemon_tea', 'Black tea / lemon tea', '🍵', 'beverage', 'vegan', [20, 0, 5, 0], 'cup:150', 'cup', 'lemon tea|black tea|ginger lemon honey|ginger tea black|sulaimani|kadha', 'l'),
];

// prettier-ignore
const BRANDS_2: FoodDef[] = [
  // ── Biscuits & cookies ────────────────────────────────────────────────────
  r('parle_20_20', 'Parle 20-20 cookies', '🍪', 'snack', 'veg', [500, 6, 65, 24], 'piece:8', 'piece', '20 20|20-20|twenty twenty|parle 20 20|butter cookies', 'GD'),
  r('milano', 'Parle Milano', '🍪', 'snack', 'veg', [510, 6, 62, 26], 'piece:12', 'piece', 'milano|parle milano|milano cookies', 'GD'),
  r('bounce', 'Sunfeast Bounce', '🍪', 'snack', 'veg', [480, 5, 70, 20], 'piece:11', 'piece', 'bounce|sunfeast bounce|bounce biscuit|cream biscuit|parle kreams|kreams', 'GD'),
  r('pure_magic', 'Britannia Pure Magic', '🍪', 'snack', 'veg', [510, 6, 62, 26.5], 'piece:12.5', 'piece', 'pure magic|britannia pure magic|pure magic chocolush', 'GD'),
  r('unibic_choco_chip', 'Unibic choco chip cookies', '🍪', 'snack', 'veg', [500, 6, 64, 24.5], 'piece:9', 'piece', 'unibic|unibic choco chip|unibic cookies', 'GD'),
  r('cream_cracker', 'Cream cracker', '🍘', 'snack', 'vegan', [450, 9, 70, 15], 'piece:7', 'piece', 'cream cracker|crackers|cracker|britannia cream cracker|salt biscuit|top biscuit', 'G'),
  r('biscafe', 'Britannia Biscafe', '🍪', 'snack', 'veg', [470, 7, 68, 19], 'piece:6', 'piece', 'biscafe|coffee biscuit|britannia biscafe', 'GD'),
  r('butter_bite', 'Priyagold Butter Bite', '🍪', 'snack', 'veg', [480, 7, 68, 20], 'piece:6', 'piece', 'butter bite|priyagold|priyagold butter bite|cnc biscuit|coconut crunchies', 'GD'),

  // ── Chips & namkeen ───────────────────────────────────────────────────────
  r('lays_cream_onion', "Lay's Cream & Onion", '🥔', 'snack', 'vegan', [545, 6.5, 52, 34.5], 'serving:25', 'serving', 'lays cream onion|american style cream onion|green lays|cream and onion chips|sour cream chips', 'Dj'),
  r('kurkure_puffcorn', 'Kurkure Puffcorn', '🌽', 'snack', 'veg', [520, 5, 62, 28], 'serving:25', 'serving', 'puffcorn|kurkure puffcorn|corn puffs|cheese balls', 'D'),
  r('cheetos', 'Cheetos', '🧀', 'snack', 'veg', [540, 6, 58, 32], 'serving:28', 'serving', 'cheetos|cheese puffs', 'D'),
  r('yellow_diamond', 'Yellow Diamond chips', '🥔', 'snack', 'vegan', [550, 6, 52, 35.5], 'serving:25', 'serving', 'yellow diamond|prataap chips|yellow diamond rings|rings', 'j'),
  r('takatak', "Haldiram's Takatak", '🔶', 'snack', 'vegan', [500, 6, 62, 25.5], 'serving:30', 'serving', 'takatak|haldiram takatak|crax|corn rings|crax rings|wheel chips'),
  r('diet_chivda', 'Roasted chivda', '🥣', 'snack', 'vegan', [420, 10, 62, 14.5], 'handful:30', 'handful', 'diet chivda|roasted chivda|diet namkeen|poha chivda|makka poha chivda', 'P'),
  r('salted_peanuts', 'Salted fried peanuts', '🥜', 'snack', 'vegan', [600, 25, 15, 49], 'handful:30', 'handful', 'salted peanuts|haldiram peanuts|fried peanuts|peanuts salted', 'P'),

  // ── Instant meals ─────────────────────────────────────────────────────────
  r('maggi_atta', 'Maggi Atta noodles (1 pack)', '🍜', 'fast_food', 'veg', [130, 3.5, 19, 4.5], 'serving:230,bowl:230', 'serving', 'maggi atta noodles|atta maggi|atta noodles|maggi nutri licious', 'G'),
  r('cup_noodles', 'Cup noodles (made up)', '🍜', 'fast_food', 'veg', [110, 2.5, 15, 4.5], 'piece:290', 'piece', 'cuppa mania|maggi cuppa mania|yippee cup|cup noodle', 'G'),
  r('soupy_noodles', 'Knorr Soupy Noodles', '🍜', 'fast_food', 'veg', [100, 2.5, 14, 3.8], 'serving:250', 'serving', 'soupy noodles|knorr soupy noodles|knorr soupy', 'G'),
  r('pazzta', 'Maggi Pazzta', '🍝', 'fast_food', 'veg', [130, 3.5, 20, 4], 'serving:200', 'serving', 'pazzta|maggi pazzta|masala penne|instant pasta', 'GD'),
  r('ready_rajma', 'Ready-to-eat rajma / chole', '🥫', 'dal', 'vegan', [120, 4.5, 14, 5], 'serving:300', 'serving', 'mtr rajma|haldiram rajma|ready rajma|ready chole|mtr chana masala|gits ready meal|haldiram minute khana', 'o'),
  r('ready_poha_upma', 'Instant poha / upma cup', '🥣', 'breakfast', 'vegan', [130, 2.5, 22, 3.8], 'piece:180', 'piece', 'mtr poha|instant poha|mtr upma|instant upma|poha cup|upma cup|rava idli mix|mtr rava idli', 'Gj'),

  // ── Dairy & spreads ───────────────────────────────────────────────────────
  r('cheese_spread', 'Cheese spread', '🧀', 'dairy', 'veg', [285, 9, 6, 25], 'tbsp:15,tsp:5', 'tbsp', 'cheese spread|amul cheese spread|britannia cheese spread|cheese dip', 'D'),
  r('fresh_cream', 'Fresh cream', '🥛', 'dairy', 'veg', [250, 2.5, 3.5, 25], 'tbsp:15', 'tbsp', 'fresh cream|amul fresh cream|cooking cream|whipped cream|dairy cream', 'D'),
  r('condensed_milk', 'Condensed milk', '🥫', 'sweet', 'veg', [321, 7.9, 54.4, 8.7], 'tbsp:20,tsp:7', 'tbsp', 'milkmaid|condensed milk|nestle milkmaid|amul mithai mate|mithai mate', 'Du'),
  r('yakult', 'Yakult', '🧃', 'dairy', 'veg', [77, 1.4, 17.5, 0], 'piece:65', 'piece', 'yakult|probiotic drink|probiotic', 'Dl'),
  r('sandwich_spread', 'Sandwich spread', '🫙', 'fat', 'veg', [380, 1, 18, 34], 'tbsp:15', 'tbsp', 'sandwich spread|veeba sandwich spread|funfoods sandwich spread|tandoori mayo|cheese mayo', 'D'),
  r('chocolate_syrup', 'Chocolate syrup', '🍫', 'sweet', 'vegan', [280, 2, 66, 1], 'tbsp:20', 'tbsp', 'chocolate syrup|hersheys syrup|chocolate sauce|caramel syrup'),

  // ── Chocolates & candy ────────────────────────────────────────────────────
  r('fuse', 'Cadbury Fuse', '🍫', 'sweet', 'veg', [495, 9.5, 56, 26], 'piece:25', 'piece', 'fuse|cadbury fuse', 'DP'),
  r('temptation', 'Cadbury Temptation', '🍫', 'sweet', 'veg', [540, 7, 56, 32], 'piece:72', 'piece', 'temptation|cadbury temptation|celebrations', 'DN'),
  r('bar_one', 'Nestle Bar-One', '🍫', 'sweet', 'veg', [470, 4, 68, 20], 'piece:22', 'piece', 'bar one|barone|bar-one', 'D'),
  r('mars', 'Mars', '🍫', 'sweet', 'veg', [450, 4, 70, 17], 'piece:51', 'piece', 'mars|mars bar|milky way', 'D'),
  r('bounty', 'Bounty', '🥥', 'sweet', 'veg', [490, 3.7, 59, 26], 'piece:57', 'piece', 'bounty', 'D'),
  r('twix', 'Twix', '🍫', 'sweet', 'veg', [495, 4.5, 64, 24], 'piece:50', 'piece', 'twix', 'GD'),
  r('galaxy', 'Galaxy', '🍫', 'sweet', 'veg', [545, 6.5, 56, 32], 'piece:56', 'piece', 'galaxy|galaxy chocolate|toblerone|amul chocolate|amul milk chocolate', 'DN'),
  r('kinder_joy', 'Kinder Joy', '🥚', 'sweet', 'veg', [560, 8, 50, 36], 'piece:20', 'piece', 'kinder joy|kinder|kinder bueno', 'GDN'),
  r('hard_candy', 'Hard candy / mints', '🍬', 'sweet', 'vegan', [390, 0, 97, 0.2], 'piece:4', 'piece', 'pulse|pulse candy|mentos|candy|polo|center fresh|chewing gum|lollipop|mango bite|kacha mango bite|hajmola candy|candies'),

  // ── Drinks ───────────────────────────────────────────────────────────────
  r('lahori_zeera', 'Lahori Zeera', '🥤', 'beverage', 'vegan', [30, 0, 7.5, 0], 'piece:160,glass:250', 'piece', 'lahori zeera|lahori|jeera soda|zeera soda|jeera masala soda', 'l'),
  r('sports_drink', 'Sports drink', '🥤', 'beverage', 'vegan', [26, 0, 6.5, 0], 'piece:500,glass:250', 'piece', 'gatorade|sports drink|enerzal|powerade|electrolyte drink|fast and up', 'l'),
  r('iced_tea', 'Iced tea (packaged)', '🧋', 'beverage', 'vegan', [32, 0, 8, 0], 'glass:250,piece:250', 'glass', 'ice tea|iced tea|lipton ice tea|nestea|lemon iced tea|peach iced tea', 'l'),
  r('cold_brew', 'Cold brew (black)', '☕', 'beverage', 'vegan', [3, 0.3, 0.3, 0], 'glass:250,piece:200', 'glass', 'cold brew|sleepy owl|black cold brew|blue tokai cold brew|americano|iced americano', 'l'),
  r('canned_coffee', 'Canned cold coffee', '☕', 'beverage', 'veg', [65, 2, 10, 1.8], 'piece:180', 'piece', 'nescafe can|canned coffee|starbucks doubleshot|bottled cold coffee|amul cafe', 'Dl'),
  r('kombucha', 'Kombucha', '🍾', 'beverage', 'vegan', [15, 0, 3.5, 0], 'piece:250', 'piece', 'kombucha', 'l'),
  r('sharbat', 'Sharbat (Rooh Afza)', '🌹', 'beverage', 'vegan', [45, 0, 11.5, 0], 'glass:250', 'glass', 'rooh afza|rooh afza sharbat|sharbat|sherbet|rose sharbat|bel sharbat|nannari sharbat|khus sharbat', 'l'),
  r('soda_water', 'Soda water', '🫧', 'beverage', 'vegan', [0, 0, 0, 0], 'glass:250,piece:300', 'glass', 'soda water|club soda|bisleri soda|sparkling water|plain soda|kinley soda', 'l'),
  r('hot_chocolate', 'Hot chocolate', '☕', 'beverage', 'veg', [90, 3.5, 11.5, 3.5], 'cup:250', 'cup', 'hot chocolate|hot cocoa|drinking chocolate', 'Dl'),

  // ── Chains ───────────────────────────────────────────────────────────────
  r('mcspicy_paneer', 'McSpicy Paneer', '🍔', 'fast_food', 'veg', [280, 10, 26, 15], 'piece:200', 'piece', 'mcspicy paneer|paneer burger|crispy paneer burger|paneer royale', 'GDo'),
  r('mcspicy_chicken', 'McSpicy Chicken', '🍔', 'fast_food', 'nonveg', [265, 12, 24, 13.5], 'piece:190', 'piece', 'mcspicy chicken|mcspicy|spicy chicken burger|chicken royale', 'GEo'),
  r('maharaja_mac', 'Maharaja Mac', '🍔', 'fast_food', 'nonveg', [240, 12, 22, 11.5], 'piece:300', 'piece', 'maharaja mac|chicken maharaja mac|veg maharaja mac|big mac', 'GDE'),
  r('mcflurry', 'McFlurry', '🍦', 'sweet', 'veg', [180, 4, 28, 6], 'piece:200', 'piece', 'mcflurry|mcflurry oreo|oreo mcflurry|blizzard|soft serve', 'GD'),
  r('paneer_pizza', 'Paneer pizza', '🍕', 'fast_food', 'veg', [260, 11, 28, 11.5], 'slice:110', 'slice', 'peppy paneer|paneer pizza|paneer tikka pizza|paneer makhani pizza|veg extravaganza', 'GD'),
  r('taco', 'Crunchy taco', '🌮', 'fast_food', 'veg', [220, 9, 20, 11.5], 'piece:80', 'piece', 'taco|tacos|crunchy taco|taco bell', 'GD'),
  r('burrito', 'Burrito', '🌯', 'fast_food', 'veg', [200, 7, 28, 6.5], 'piece:250', 'piece', 'burrito|burrito bowl|rice bowl|naked burrito', 'GD'),
  r('quesadilla', 'Quesadilla', '🫓', 'fast_food', 'veg', [270, 11, 26, 13.5], 'piece:150', 'piece', 'quesadilla|quesadillas', 'GD'),
  r('mac_and_cheese', 'Mac and cheese', '🧀', 'fast_food', 'veg', [200, 8, 22, 9], 'bowl:200', 'bowl', 'mac and cheese|mac n cheese|macaroni cheese|macaroni', 'GD'),
  r('peri_peri_fries', 'Peri peri fries', '🍟', 'fast_food', 'vegan', [320, 3.5, 40, 16.5], 'serving:110', 'serving', 'peri peri fries|masala fries|loaded fries|cheese fries|wedges|potato wedges', 'j'),
  r('paneer_wrap', 'Paneer tikka wrap', '🌯', 'fast_food', 'veg', [230, 9.5, 26, 10], 'piece:200', 'piece', 'paneer wrap|paneer tikka wrap|paneer roll|veg wrap|mexican wrap', 'GD'),
];

// prettier-ignore
const GROCERY: FoodDef[] = [
  // Raw, as bought: for weighing out home cooking.
  r('atta_raw', 'Wheat flour (atta, raw)', '🌾', 'bread', 'vegan', [340, 13.2, 72, 2.5], 'serving:50,cup:120,tbsp:8', 'serving', 'atta|wheat flour|whole wheat flour|aashirvaad atta|fortune atta|pillsbury atta|chakki atta|gehu ka atta', 'Gu'),
  r('maida_raw', 'Maida (raw)', '🌾', 'bread', 'vegan', [364, 10.3, 76.3, 1], 'serving:50,cup:125,tbsp:8', 'serving', 'maida|all purpose flour|refined flour|plain flour', 'Gu'),
  r('besan_raw', 'Besan (raw)', '🌾', 'dal', 'vegan', [387, 22.4, 57.8, 6.7], 'serving:50,cup:92,tbsp:7', 'serving', 'besan|gram flour|chickpea flour|besan flour', 'u'),
  r('sooji_raw', 'Sooji (raw)', '🌾', 'breakfast', 'vegan', [360, 12.7, 72.8, 1], 'serving:50,cup:167,tbsp:10', 'serving', 'sooji|suji|rava|semolina|bombay rava', 'Gu'),
  r('rice_raw', 'Rice (raw)', '🍚', 'rice', 'vegan', [365, 7.1, 80, 0.7], 'serving:50,cup:185,katori:150', 'serving', 'raw rice|uncooked rice|basmati rice raw|india gate|daawat|kohinoor rice|sona masoori|kolam rice', 'u'),
  r('poha_raw', 'Poha (raw)', '🍚', 'breakfast', 'vegan', [346, 6.6, 77, 1.2], 'serving:50,cup:60', 'serving', 'raw poha|flattened rice|beaten rice|aval|chivda poha'),
  r('sabudana_raw', 'Sabudana (raw)', '⚪', 'breakfast', 'vegan', [358, 0.2, 88.7, 0], 'serving:50,cup:150,tbsp:10', 'serving', 'raw sabudana|sago|tapioca pearls|sabudana dry', 'u'),
  r('toor_dal_raw', 'Toor dal (raw)', '🫘', 'dal', 'vegan', [343, 22, 63, 1.5], 'serving:50,cup:200,katori:150', 'serving', 'raw toor dal|tata sampann toor dal|arhar dal raw|tuvar dal raw|uncooked dal'),
  r('moong_dal_raw', 'Moong dal (raw)', '🫘', 'dal', 'vegan', [348, 24, 60, 1.2], 'serving:50,cup:200,katori:150', 'serving', 'raw moong dal|moong dal dry|yellow moong raw|green moong raw'),
  r('masoor_dal_raw', 'Masoor dal (raw)', '🫘', 'dal', 'vegan', [352, 24.6, 63, 1.1], 'serving:50,cup:200,katori:150', 'serving', 'raw masoor dal|red lentils|masoor raw'),
  r('chana_dal_raw', 'Chana dal (raw)', '🫘', 'dal', 'vegan', [360, 20.8, 60, 5.6], 'serving:50,cup:200,katori:150', 'serving', 'raw chana dal|bengal gram|chana dal dry'),
  r('urad_dal_raw', 'Urad dal (raw)', '🫘', 'dal', 'vegan', [341, 25, 59, 1.6], 'serving:50,cup:200,katori:150', 'serving', 'raw urad dal|urad dal|black gram|udad dal'),
  r('rajma_raw', 'Rajma (raw)', '🫘', 'dal', 'vegan', [333, 23.6, 60, 0.8], 'serving:50,cup:185,handful:30', 'serving', 'raw rajma|kidney beans|rajma dry', 'u'),
  r('kabuli_chana_raw', 'Kabuli chana (raw)', '🫘', 'dal', 'vegan', [364, 19.3, 61, 6], 'serving:50,cup:200,handful:30', 'serving', 'raw chana|kabuli chana|chickpeas raw|safed chana|dry chickpeas', 'u'),
  r('ragi_flour', 'Ragi flour (raw)', '🌾', 'bread', 'vegan', [328, 7.3, 72, 1.3], 'serving:50,cup:120,tbsp:8', 'serving', 'ragi flour|nachni atta|ragi atta|finger millet flour'),
  r('jowar_flour', 'Jowar flour (raw)', '🌾', 'bread', 'vegan', [349, 10.4, 72.6, 1.9], 'serving:50,cup:120,tbsp:8', 'serving', 'jowar flour|jowar atta|sorghum flour'),
  r('bajra_flour', 'Bajra flour (raw)', '🌾', 'bread', 'vegan', [361, 11.6, 67.5, 5], 'serving:50,cup:120,tbsp:8', 'serving', 'bajra flour|bajra atta|pearl millet flour'),
];

/** Brand and everyday names for foods already in the base table. */
const EXTRA_ALIASES: Record<string, string[]> = {
  bread_white: ['britannia bread', 'modern bread', 'harvest gold', 'sandwich bread'],
  bread_brown: ['britannia brown bread', 'english oven', 'multigrain bread', 'whole wheat bread'],
  whey: [
    'muscleblaze',
    'muscleblaze whey',
    'on whey',
    'optimum nutrition',
    'gold standard whey',
    'avvatar',
    'avvatar whey',
    'as it is whey',
    'nakpro',
  ],
  peanut_butter: [
    'pintola',
    'myfitness',
    'myfitness peanut butter',
    'sundrop peanut butter',
    'alpino',
  ],
  oats: ['quaker oats', 'saffola oats', 'rolled oats', 'true elements oats'],
  cornflakes: ['kelloggs corn flakes', 'kelloggs cornflakes', 'corn flakes'],
  muesli: ['kelloggs muesli', 'yogabar muesli', 'granola'],
  ghee: ['amul ghee', 'patanjali ghee', 'gowardhan ghee', 'desi ghee'],
  butter: ['amul butter'],
  paneer: ['amul paneer', 'mother dairy paneer'],
  cheese_slice: ['amul cheese slice', 'britannia cheese slice', 'go cheese'],
  curd: ['amul dahi', 'mother dairy dahi', 'nestle dahi', 'amul masti dahi'],
  milk_toned: [
    'amul taaza',
    'mother dairy toned milk',
    'nandini milk',
    'aavin milk',
    'tetra pack milk',
  ],
  milk_full: ['amul gold', 'mother dairy full cream', 'full cream milk'],
  buttermilk: ['amul masti', 'masti chaas', 'amul chaas', 'amul buttermilk'],
  lassi: ['amul lassi', 'mango lassi', 'sweet lassi'],
  ice_cream: [
    'amul ice cream',
    'kwality walls',
    'vadilal',
    'baskin robbins',
    'naturals ice cream',
    'havmor',
    'amul rajbhog',
    'sundae cup',
    'ice cream cup',
  ],
  rusk: ['britannia toastea', 'parle rusk', 'toast rusk'],
  french_fries: ['mccain fries', 'mcd fries', 'mcdonalds fries'],
  pizza: [
    'dominos',
    'pizza hut',
    'margherita pizza',
    'farmhouse pizza',
    'la pinoz',
    'ovenstory',
    'mojo pizza',
  ],
  burger: ['mcveggie', 'mc veggie', 'burger king', 'veg whopper'],
  coffee_milk: [
    'nescafe',
    'bru',
    'bru coffee',
    'nescafe coffee',
    'starbucks latte',
    'ccd cappuccino',
    'third wave coffee',
    'blue tokai',
    'flat white',
  ],
  cold_coffee: [
    'frappe',
    'frappuccino',
    'starbucks frappuccino',
    'cafe frappe',
    'ccd cold coffee',
    'starbucks cold coffee',
    'third wave cold coffee',
  ],
  chai: [
    'tata tea',
    'red label',
    'taj mahal tea',
    'cutting chai',
    'chaayos',
    'chai point',
    'irani chai',
  ],
  green_tea: ['lipton green tea', 'tetley green tea', 'organic india green tea'],
  instant_noodles: ['maggi masala', 'maggi noodles', 'chings noodles', 'wai wai', 'knorr noodles'],
  dark_chocolate: ['amul dark chocolate', 'lindt', 'bournville dark'],
  honey: ['dabur honey', 'saffola honey'],
  jam: ['kissan jam', 'mixed fruit jam'],
  oil: ['fortune oil', 'saffola oil', 'refined oil', 'sunflower oil', 'mustard oil'],
  makhana: ['farmley makhana', 'roasted makhana', 'phool makhana'],
  greek_yogurt: [
    'epigamia',
    'epigamia greek yogurt',
    'milky mist greek yogurt',
    'danone greek yogurt',
  ],
  chicken_biryani: [
    'behrouz',
    'behrouz biryani',
    'paradise biryani',
    'biryani by kilo',
    'meghana biryani',
    'ambur biryani',
    'dum biryani',
  ],
  kathi_roll: ['faasos', 'faasos wrap', 'rolls mania', 'kolkata roll'],
  veg_momos: ['wow momo', 'wow momos'],
  soy_chunks: ['fortune soya chunks', 'nutrela soya chunks'],
  namkeen: ['bikano', 'bikanervala namkeen', 'haldiram namkeen', 'aloo lachha'],
  biscuits: ['tiger glucose', 'sunfeast glucose', 'priyagold glucose'],
};

function withMore(): FoodDef[] {
  const norm = (list: readonly string[]) => list.map(normalizeFoodName).filter(Boolean);
  const more = [...DISHES, ...REGIONAL, ...BRANDS, ...BRANDS_2, ...GROCERY];
  // A dish with its own row owns its name; base rows that used it as a loose alias let go.
  const named = new Set(more.flatMap((f) => norm([f.name, f.id.replace(/_/g, ' ')])));
  const base = BASE.map((f) => ({
    ...f,
    aliases: [...f.aliases, ...(EXTRA_ALIASES[f.id] ?? [])].filter(
      (a) => !named.has(normalizeFoodName(a)),
    ),
  }));

  // Every other alias is first come, first served, so the original table keeps its matches.
  const taken = new Set([
    ...named,
    ...base.flatMap((f) => norm([f.name, f.id.replace(/_/g, ' ')])),
  ]);
  const fresh = (f: FoodDef) => {
    const own = new Set(norm([f.name, f.id.replace(/_/g, ' ')]));
    const kept = new Set<string>();
    return {
      ...f,
      aliases: f.aliases.filter((a) => {
        const k = normalizeFoodName(a);
        if (!k || kept.has(k) || (taken.has(k) && !own.has(k))) return false;
        kept.add(k);
        taken.add(k);
        own.add(k);
        return true;
      }),
    };
  };
  return [...base.map(fresh), ...more.map(fresh)];
}

export const ALL_FOODS: FoodDef[] = withMore();
