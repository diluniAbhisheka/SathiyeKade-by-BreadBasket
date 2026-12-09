import { GroceryItem, MerchantProduct } from '../types';

export interface CatalogProduct {
  id: string;
  canonicalName: string;
  category: string;
  defaultUnit: string;
  priceUnit: 'kg' | 'pcs' | 'L' | 'pack' | 'bundle' | 'bottle';
  icon: string;
  aliases: string[]; // English, Sinhala, Tamil, and Sri Lankan transliterations
}

export interface ProductMatchResult {
  catalogId: string | null;
  canonicalName: string;
  category: string;
  icon: string;
  quantity: number;
  unit: string;
  normalizedBaseQty: number; // In canonical priceUnit (e.g., kg, pcs, L)
  priceUnit: CatalogProduct['priceUnit'];
  matchConfidence: 'exact' | 'high' | 'uncertain' | 'unmatched';
  needsConfirmation: boolean;
  reason?: string;
  suggestions: CatalogProduct[];
}

export const PRODUCT_CATALOG: CatalogProduct[] = [
  {
    id: 'cat-rice-keeri-samba',
    canonicalName: 'Keeri Samba Rice',
    category: 'Grains & Rice',
    defaultUnit: '5kg pack',
    priceUnit: 'kg',
    icon: '🍚',
    aliases: [
      'keeri samba',
      'keeri samba rice',
      'samba rice',
      'samba',
      'rice',
      'hal',
      'haal',
      'කීරි සම්බා',
      'සම්බා',
      'හාල්',
      'සහල්',
      'arisi',
      'சம்பா அரிசி',
      'அரிசி',
      'nadu rice',
      'nadu',
      'kakulu',
    ],
  },
  {
    id: 'cat-coconut',
    canonicalName: 'Fresh Coconut (Medium)',
    category: 'Fresh Produce',
    defaultUnit: 'pcs',
    priceUnit: 'pcs',
    icon: '🥥',
    aliases: [
      'coconut',
      'coconuts',
      'fresh coconut',
      'pol',
      'pol gedi',
      'pol gediya',
      'පොල්',
      'පොල් ගෙඩි',
      'thengai',
      'thengay',
      'தேங்காய்',
    ],
  },
  {
    id: 'cat-red-dhal',
    canonicalName: 'Red Mysoor Dhal',
    category: 'Pulses & Staples',
    defaultUnit: 'kg',
    priceUnit: 'kg',
    icon: '🍲',
    aliases: [
      'red dhal',
      'dhal',
      'dal',
      'mysoor dhal',
      'mysore dhal',
      'red lentils',
      'lentils',
      'parippu',
      'rathu parippu',
      'පරිප්පු',
      'රතු පරිප්පු',
      'paruppu',
      'mysore paruppu',
      'பருப்பு',
      'மைசூர் பருப்பு',
    ],
  },
  {
    id: 'cat-red-onions',
    canonicalName: 'Local Red Onions',
    category: 'Fresh Produce',
    defaultUnit: '500g',
    priceUnit: 'kg',
    icon: '🧅',
    aliases: [
      'red onion',
      'red onions',
      'local red onions',
      'shallots',
      'small onions',
      'rathu lunu',
      'rathu loonu',
      'lunu',
      'loonu',
      'onion',
      'onions',
      'රතු ලූනු',
      'ලූනු',
      'chinna vengayam',
      'vengayam',
      'சின்ன வெங்காயம்',
      'வெங்காயம்',
    ],
  },
  {
    id: 'cat-carrots',
    canonicalName: 'Nuwara Eliya Carrots',
    category: 'Fresh Produce',
    defaultUnit: '500g',
    priceUnit: 'kg',
    icon: '🥕',
    aliases: [
      'carrot',
      'carrots',
      'nuwara eliya carrots',
      'කැරට්',
      'கேரட்',
    ],
  },
  {
    id: 'cat-tomatoes',
    canonicalName: 'Ripe Country Tomatoes',
    category: 'Fresh Produce',
    defaultUnit: 'kg',
    priceUnit: 'kg',
    icon: '🍅',
    aliases: [
      'tomato',
      'tomatoes',
      'country tomatoes',
      'vine tomatoes',
      'thakkali',
      'takkali',
      'තක්කාලි',
      'தக்காளி',
    ],
  },
  {
    id: 'cat-eggs',
    canonicalName: 'Farm Fresh Eggs',
    category: 'Dairy & Eggs',
    defaultUnit: 'pcs',
    priceUnit: 'pcs',
    icon: '🥚',
    aliases: [
      'egg',
      'eggs',
      'brown eggs',
      'white eggs',
      'farm eggs',
      'biththara',
      'bittara',
      'බිත්තර',
      'muttai',
      'முட்டை',
    ],
  },
  {
    id: 'cat-green-chillies',
    canonicalName: 'Spicy Green Chillies',
    category: 'Fresh Produce',
    defaultUnit: '100g',
    priceUnit: 'kg',
    icon: '🌶️',
    aliases: [
      'green chilli',
      'green chillies',
      'green chili',
      'green chilies',
      'chillies',
      'chilli',
      'amu miris',
      'miris',
      'අමු මිරිස්',
      'මිරිස්',
      'pachai milagai',
      'milagai',
      'பச்சை மிளகாய்',
      'மிளகாய்',
    ],
  },
  {
    id: 'cat-fresh-milk',
    canonicalName: 'Fresh Cow Milk (1L)',
    category: 'Dairy & Eggs',
    defaultUnit: 'bottle',
    priceUnit: 'L',
    icon: '🥛',
    aliases: [
      'milk',
      'fresh milk',
      'cow milk',
      'highland milk',
      'kiri',
      'elakiri',
      'කිරි',
      'එළකිරි',
      'paal',
      'pal',
      'பால்',
    ],
  },
  {
    id: 'cat-gotukola',
    canonicalName: 'Gotukola Fresh Herb Bundles',
    category: 'Fresh Produce',
    defaultUnit: 'bundle',
    priceUnit: 'bundle',
    icon: '🥬',
    aliases: [
      'gotukola',
      'gotu kola',
      'mukunuwenna',
      'greens',
      'pala',
      'ගොටුකොළ',
      'පලා',
      'vallarai',
      'கீரை',
      'வல்லாரை',
    ],
  },
  {
    id: 'cat-bananas',
    canonicalName: 'Embul Bananas',
    category: 'Fruits',
    defaultUnit: 'kg',
    priceUnit: 'kg',
    icon: '🍌',
    aliases: [
      'banana',
      'bananas',
      'embul banana',
      'embul',
      'kehel',
      'kesel',
      'rath kehel',
      'කෙසෙල්',
      'ඇඹුල් කෙසෙල්',
      'vazhaipazham',
      'வாழைப்பழம்',
    ],
  },
  {
    id: 'cat-curry-leaves',
    canonicalName: 'Fresh Curry Leaves',
    category: 'Fresh Produce',
    defaultUnit: 'bundle',
    priceUnit: 'bundle',
    icon: '🌿',
    aliases: [
      'curry leaves',
      'curry leaf',
      'karapincha',
      'කරපිංචා',
      'karuveppilai',
      'கறிவேப்பிலை',
    ],
  },
  {
    id: 'cat-potatoes',
    canonicalName: 'Nuwara Eliya Potatoes',
    category: 'Fresh Produce',
    defaultUnit: 'kg',
    priceUnit: 'kg',
    icon: '🥔',
    aliases: [
      'potato',
      'potatoes',
      'ala',
      'arthapal',
      'අල',
      'අර්තාපල්',
      'urulaikizhangu',
      'உருளைக்கிழங்கு',
    ],
  },
  {
    id: 'cat-sugar',
    canonicalName: 'White Sugar',
    category: 'Pulses & Staples',
    defaultUnit: 'kg',
    priceUnit: 'kg',
    icon: '🧂',
    aliases: [
      'sugar',
      'white sugar',
      'brown sugar',
      'seeni',
      'sini',
      'සීනි',
      'சீனி',
      'சர்க்கரை',
    ],
  },
  {
    id: 'cat-garlic',
    canonicalName: 'Garlic',
    category: 'Fresh Produce',
    defaultUnit: '250g',
    priceUnit: 'kg',
    icon: '🧄',
    aliases: [
      'garlic',
      'sudu lunu',
      'sudulunu',
      'සුදු ලූනු',
      'poondu',
      'பூண்டு',
    ],
  },
];

// Sinhala / Tamil spoken number words commonly used in lists
const SPOKEN_NUMBER_MAP: Record<string, number> = {
  eka: 1,
  ekak: 1,
  dekak: 2,
  deka: 2,
  thunak: 3,
  tuna: 3,
  hatharak: 4,
  pahak: 5,
  hayak: 6,
  onnu: 1,
  rendu: 2,
  moonu: 3,
  naalu: 4,
  anju: 5,
  half: 0.5,
  baage: 0.5,
  bage: 0.5,
  arai: 0.5,
  quarter: 0.25,
  kaal: 0.25,
};

export function parseRawInputQuantityAndUnit(rawInput: string): {
  cleanedName: string;
  quantity: number | null;
  unit: string | null;
} {
  let working = rawInput.trim().replace(/^\+\s*/, '');

  // Check for explicit 5kg / 500g / 250g / 100g / 1kg / 2L / 500ml / 2 pcs patterns
  const weightUnitRegex = /(\d+(?:\.\d+)?)\s*(kg|kilo|kilos|g|gm|gms|grams|ml|l|litre|litres|liter|liters|pcs|pc|pack|packs|pkt|bottle|bottles|bundle|bundles|miti|dozen|doz|gedi)\b/i;
  const weightMatch = working.match(weightUnitRegex);

  let quantity: number | null = null;
  let unit: string | null = null;

  if (weightMatch) {
    const val = parseFloat(weightMatch[1]);
    const rawUnit = weightMatch[2].toLowerCase();
    working = working.replace(weightMatch[0], ' ').replace(/\s+/g, ' ').trim();

    if (rawUnit === 'g' || rawUnit === 'gm' || rawUnit === 'gms' || rawUnit === 'grams') {
      if (val === 500) {
        quantity = 1;
        unit = '500g';
      } else if (val === 250) {
        quantity = 1;
        unit = '250g';
      } else if (val === 100) {
        quantity = 1;
        unit = '100g';
      } else if (val >= 1000 && val % 1000 === 0) {
        quantity = val / 1000;
        unit = 'kg';
      } else {
        quantity = val;
        unit = 'g';
      }
    } else if (rawUnit === 'kg' || rawUnit === 'kilo' || rawUnit === 'kilos') {
      if (val === 5 && /rice|samba|hal|haal|arisi|හාල්|සම්බා/i.test(rawInput)) {
        quantity = 1;
        unit = '5kg pack';
      } else {
        quantity = val;
        unit = 'kg';
      }
    } else if (rawUnit === 'l' || rawUnit === 'litre' || rawUnit === 'litres' || rawUnit === 'liter' || rawUnit === 'liters') {
      quantity = val;
      unit = 'L';
    } else if (rawUnit === 'ml') {
      quantity = val;
      unit = 'ml';
    } else if (rawUnit === 'pack' || rawUnit === 'packs' || rawUnit === 'pkt') {
      quantity = val;
      unit = 'pack';
    } else if (rawUnit === 'bottle' || rawUnit === 'bottles') {
      quantity = val;
      unit = 'bottle';
    } else if (rawUnit === 'bundle' || rawUnit === 'bundles' || rawUnit === 'miti') {
      quantity = val;
      unit = 'bundle';
    } else if (rawUnit === 'dozen' || rawUnit === 'doz') {
      quantity = val;
      unit = 'dozen';
    } else {
      quantity = val;
      unit = 'pcs';
    }
  } else {
    // Check standalone number at start or end, e.g., "coconut 2" or "2 coconuts"
    const numMatch = working.match(/(?:^|\s)(\d+(?:\.\d+)?)(?:\s|$)/);
    if (numMatch) {
      quantity = parseFloat(numMatch[1]);
      working = working.replace(numMatch[0], ' ').replace(/\s+/g, ' ').trim();
    } else {
      // Check spoken Sinhala/Tamil number words
      const tokens = working.toLowerCase().split(/\s+/);
      for (const tok of tokens) {
        if (SPOKEN_NUMBER_MAP[tok] !== undefined) {
          quantity = SPOKEN_NUMBER_MAP[tok];
          working = working.replace(new RegExp(`\\b${tok}\\b`, 'i'), ' ').replace(/\s+/g, ' ').trim();
          break;
        }
      }
    }
  }

  return {
    cleanedName: working || rawInput.trim(),
    quantity,
    unit,
  };
}

/**
 * Converts a display quantity + unit into canonical base quantity for price multiplication.
 * E.g. 1 x "5kg pack" -> 5 kg, 1 x "500g" -> 0.5 kg, 1 x "dozen" -> 12 pcs, 500 x "ml" -> 0.5 L.
 */
export function normalizeToBaseQuantity(
  quantity: number,
  unit: string,
  priceUnit: CatalogProduct['priceUnit']
): number {
  const q = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
  const u = unit.trim().toLowerCase();

  if (priceUnit === 'kg') {
    if (u === '5kg pack') return q * 5;
    if (u === 'kg') return q;
    if (u === '500g') return q * 0.5;
    if (u === '250g') return q * 0.25;
    if (u === '100g') return q * 0.1;
    if (u === 'g') return q / 1000;
    if (u === 'pack') return q * 1;
    return q;
  }

  if (priceUnit === 'L') {
    if (u === 'l' || u === 'bottle') return q;
    if (u === 'ml') return q / 1000;
    return q;
  }

  if (priceUnit === 'pcs') {
    if (u === 'dozen') return q * 12;
    if (u === 'pack') return q * 10; // standard 10-pack eggs
    return q;
  }

  return q;
}

function normalizeTokenText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[()\-.,/+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreAliasSimilarity(queryNorm: string, aliasNorm: string): number {
  if (!queryNorm || !aliasNorm) return 0;
  if (queryNorm === aliasNorm) return 1.0;
  if (queryNorm.includes(aliasNorm) && aliasNorm.length >= 3) {
    return 0.85 + Math.min(0.1, aliasNorm.length / Math.max(queryNorm.length, 1) * 0.1);
  }
  if (aliasNorm.includes(queryNorm) && queryNorm.length >= 3) {
    return 0.78 + Math.min(0.12, queryNorm.length / Math.max(aliasNorm.length, 1) * 0.12);
  }

  // Word overlap score
  const qWords = new Set(queryNorm.split(' ').filter((w) => w.length >= 2));
  const aWords = new Set(aliasNorm.split(' ').filter((w) => w.length >= 2));
  if (qWords.size === 0 || aWords.size === 0) return 0;

  let overlap = 0;
  for (const w of qWords) {
    if (aWords.has(w)) overlap += 1;
  }
  if (overlap === 0) return 0;
  return (overlap / Math.max(qWords.size, aWords.size)) * 0.75;
}

/**
 * Matches a multilingual grocery string (or AI-extracted item) against the product catalog
 * plus any live merchant products. Never invents prices or stock.
 */
export function matchGroceryInput(
  rawInput: string,
  overrideQty?: number,
  overrideUnit?: string,
  extraMerchantProducts: MerchantProduct[] = []
): ProductMatchResult {
  const parsed = parseRawInputQuantityAndUnit(rawInput);
  const queryNorm = normalizeTokenText(parsed.cleanedName);

  // Build dynamic search pool: canonical catalog + any extra merchant items not already in catalog
  const catalogPool: CatalogProduct[] = [...PRODUCT_CATALOG];
  for (const mp of extraMerchantProducts) {
    const mpNorm = normalizeTokenText(mp.name);
    const alreadyExists = catalogPool.some((c) =>
      c.aliases.some((a) => scoreAliasSimilarity(mpNorm, normalizeTokenText(a)) >= 0.85)
    );
    if (!alreadyExists) {
      const pu: CatalogProduct['priceUnit'] = mp.unit.includes('kg')
        ? 'kg'
        : mp.unit.includes('L') || mp.unit.includes('bottle')
        ? 'L'
        : mp.unit.includes('bundle')
        ? 'bundle'
        : mp.unit.includes('pack')
        ? 'pack'
        : 'pcs';
      catalogPool.push({
        id: `merchant-cat-${mp.id}`,
        canonicalName: mp.name,
        category: mp.category,
        defaultUnit: mp.unit.replace(/^per\s+/i, '') || 'pcs',
        priceUnit: pu,
        icon: mp.icon || '🛒',
        aliases: [mp.name],
      });
    }
  }

  const scored: Array<{ product: CatalogProduct; score: number }> = [];
  for (const product of catalogPool) {
    let bestForProduct = scoreAliasSimilarity(queryNorm, normalizeTokenText(product.canonicalName));
    for (const alias of product.aliases) {
      const s = scoreAliasSimilarity(queryNorm, normalizeTokenText(alias));
      if (s > bestForProduct) bestForProduct = s;
    }
    if (bestForProduct > 0) {
      scored.push({ product, score: bestForProduct });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  const suggestions = scored.slice(0, 3).map((s) => s.product);

  const finalQty =
    overrideQty !== undefined && Number.isFinite(overrideQty) && overrideQty > 0
      ? overrideQty
      : parsed.quantity ?? 1;

  if (top && top.score >= 0.85) {
    const unit = overrideUnit || parsed.unit || top.product.defaultUnit;
    return {
      catalogId: top.product.id,
      canonicalName: top.product.canonicalName,
      category: top.product.category,
      icon: top.product.icon,
      quantity: finalQty,
      unit,
      normalizedBaseQty: normalizeToBaseQuantity(finalQty, unit, top.product.priceUnit),
      priceUnit: top.product.priceUnit,
      matchConfidence: top.score >= 0.96 ? 'exact' : 'high',
      needsConfirmation: false,
      suggestions,
    };
  }

  if (top && top.score >= 0.45) {
    const unit = overrideUnit || parsed.unit || top.product.defaultUnit;
    return {
      catalogId: top.product.id,
      canonicalName: top.product.canonicalName,
      category: top.product.category,
      icon: top.product.icon,
      quantity: finalQty,
      unit,
      normalizedBaseQty: normalizeToBaseQuantity(finalQty, unit, top.product.priceUnit),
      priceUnit: top.product.priceUnit,
      matchConfidence: 'uncertain',
      needsConfirmation: true,
      reason: `Matched "${rawInput}" to "${top.product.canonicalName}" with moderate certainty — please confirm.`,
      suggestions,
    };
  }

  const fallbackUnit = overrideUnit || parsed.unit || 'pcs';
  return {
    catalogId: null,
    canonicalName: parsed.cleanedName || rawInput.trim(),
    category: 'Custom / Unmatched',
    icon: '🛒',
    quantity: finalQty,
    unit: fallbackUnit,
    normalizedBaseQty: finalQty,
    priceUnit: 'pcs',
    matchConfidence: 'unmatched',
    needsConfirmation: true,
    reason: 'Not found in the Kandy product catalog — prices will be marked as missing until matched.',
    suggestions: PRODUCT_CATALOG.slice(0, 4),
  };
}

export function buildGroceryItemFromMatch(
  rawInput: string,
  match: ProductMatchResult,
  source: GroceryItem['source'] = 'manual',
  overrideNeedsConfirmation?: boolean
): GroceryItem {
  return {
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    catalogId: match.catalogId || undefined,
    name: match.canonicalName,
    category: match.category,
    unit: match.unit,
    quantity: match.quantity,
    normalizedBaseQty: match.normalizedBaseQty,
    priceUnit: match.priceUnit,
    inputRaw: rawInput,
    icon: match.icon,
    matchConfidence: match.matchConfidence,
    needsConfirmation: overrideNeedsConfirmation ?? match.needsConfirmation,
    matchReason: match.reason,
    source,
  };
}
