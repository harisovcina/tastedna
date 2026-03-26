
export interface Ingredient {
  id: string;
  name: string;
  aliases: string[];
  scientificName: string | null;
  description: string;
  entityId: number | null;
  category: string;
  foodGroup: string;
  compoundIds: string[];
  flavorProfile: string[];
  dietary: {
    vegan: boolean;
    vegetarian: boolean;
    glutenFree: boolean;
    dairyFree: boolean;
    nutFree: boolean;
    eggFree: boolean;
    alcoholFree: boolean;
    halal: boolean;
    kosher: boolean;
  };
  allergens: string[];
  nutrition: { calories: number; protein: number; fat: number; carbs: number; fiber: number } | null;
  cuisines: string[];
  season: string[] | null;
  pairingCount: number;
  topPairings: string[];
  substitutes: string[];
  chordPosition: number;
  clusterId: number;
  clusterLabel: string;
  recipePopularity: { count: number; score: number; rank: number } | null;
}

export interface Compound {
  id: string;
  name: string;
  flavorProfile: string[];
}

export interface Pairing {
  ingredientA: string;
  ingredientB: string;
  sharedCompounds: string[];
  overlapScore: number;
  cuisineFrequency: Record<string, number>;
  traditionalScore?: number;
  recipeCooccurrence?: number;
  recipeCount?: number;
  source?: 'compound' | 'recipe';
}

export interface FlavorDatabase {
  ingredients: Ingredient[];
  ingredientMap: Map<string, Ingredient>;
  ingredientByName: Map<string, Ingredient>;
  compounds: Compound[];
  compoundMap: Map<string, Compound>;
  compoundByName: Map<string, Compound>;
  pairings: Pairing[];
  pairingIndex: Map<string, Pairing[]>;
}

let db: FlavorDatabase | null = null;

export function loadDatabase(): FlavorDatabase {
  if (db) return db;

  // Data is embedded as string constants to ensure Vercel bundles it
  const { RAW_INGREDIENTS, RAW_COMPOUNDS, RAW_PAIRINGS } = require('./_data');
  const ingredients: Ingredient[] = JSON.parse(RAW_INGREDIENTS);
  const compounds: Compound[] = JSON.parse(RAW_COMPOUNDS);
  const pairings: Pairing[] = JSON.parse(RAW_PAIRINGS);

  const ingredientMap = new Map<string, Ingredient>();
  const ingredientByName = new Map<string, Ingredient>();
  for (const i of ingredients) {
    ingredientMap.set(i.id, i);
    ingredientByName.set(i.name.toLowerCase(), i);
    for (const alias of i.aliases) {
      ingredientByName.set(alias.toLowerCase(), i);
    }
  }

  const compoundMap = new Map<string, Compound>();
  const compoundByName = new Map<string, Compound>();
  for (const c of compounds) {
    compoundMap.set(c.id, c);
    compoundByName.set(c.name.toLowerCase(), c);
  }

  const pairingIndex = new Map<string, Pairing[]>();
  for (const p of pairings) {
    if (!pairingIndex.has(p.ingredientA)) pairingIndex.set(p.ingredientA, []);
    if (!pairingIndex.has(p.ingredientB)) pairingIndex.set(p.ingredientB, []);
    pairingIndex.get(p.ingredientA)!.push(p);
    pairingIndex.get(p.ingredientB)!.push(p);
  }

  db = { ingredients, ingredientMap, ingredientByName, compounds, compoundMap, compoundByName, pairings, pairingIndex };
  return db;
}

// ── Query helpers ──

export function lookupIngredient(db: FlavorDatabase, name: string): Ingredient | null {
  const q = name.trim().toLowerCase();
  const exact = db.ingredientByName.get(q);
  if (exact) return exact;
  for (const ing of db.ingredients) {
    if (ing.name.toLowerCase().startsWith(q)) return ing;
  }
  for (const ing of db.ingredients) {
    if (ing.name.toLowerCase().includes(q)) return ing;
  }
  return null;
}

function culinaryScore(p: Pairing): number {
  const overlap = p.overlapScore;
  const recipe = p.recipeCooccurrence ?? 0;
  const traditional = p.traditionalScore ?? 0;
  const cuisineTotal = Object.values(p.cuisineFrequency).reduce((s, v) => s + v, 0);
  const cuisineNorm = Math.min(cuisineTotal / 100, 1);
  return overlap * 0.25 + recipe * 0.30 + cuisineNorm * 0.20 + traditional * 0.25;
}

export function getTopPairings(
  db: FlavorDatabase,
  ingredientId: string,
  limit = 10,
  sortBy: 'culinary' | 'overlap' | 'recipe' | 'traditional' | 'surprising' = 'culinary',
) {
  const pairings = db.pairingIndex.get(ingredientId) || [];
  const sorted = [...pairings].sort((a, b) => {
    switch (sortBy) {
      case 'overlap': return b.overlapScore - a.overlapScore;
      case 'recipe': return (b.recipeCount ?? 0) - (a.recipeCount ?? 0);
      case 'traditional': return (b.traditionalScore ?? b.overlapScore) - (a.traditionalScore ?? a.overlapScore);
      case 'surprising':
        return (b.overlapScore * (1 - (b.recipeCooccurrence ?? 0))) - (a.overlapScore * (1 - (a.recipeCooccurrence ?? 0)));
      default: return culinaryScore(b) - culinaryScore(a);
    }
  });
  return sorted.slice(0, limit).map((p) => {
    const otherId = p.ingredientA === ingredientId ? p.ingredientB : p.ingredientA;
    const other = db.ingredientMap.get(otherId);
    return {
      ingredientId: otherId,
      name: other?.name ?? otherId,
      category: other?.category ?? 'unknown',
      foodGroup: other?.foodGroup ?? 'unknown',
      overlapScore: Math.round(p.overlapScore * 100),
      sharedCompoundCount: p.sharedCompounds.length,
      connectionType: p.overlapScore >= 0.3 ? 'harmony' : p.overlapScore < 0.15 ? 'contrast' : 'bridge',
      recipeCooccurrence: p.recipeCooccurrence ?? 0,
      recipeCount: p.recipeCount ?? 0,
      source: p.source ?? 'compound',
      culinaryScore: Math.round(culinaryScore(p) * 100),
    };
  });
}

export function compareIngredients(db: FlavorDatabase, idA: string, idB: string) {
  const ingA = db.ingredientMap.get(idA);
  const ingB = db.ingredientMap.get(idB);
  if (!ingA || !ingB) return null;

  const directPairing = (db.pairingIndex.get(idA) || []).find(
    (p) => (p.ingredientA === idA && p.ingredientB === idB) || (p.ingredientA === idB && p.ingredientB === idA),
  );

  const compoundsA = new Set(ingA.compoundIds);
  const compoundsB = new Set(ingB.compoundIds);
  const shared = [...compoundsA].filter((c) => compoundsB.has(c));

  const partnersA = new Set((db.pairingIndex.get(idA) || []).map((p) => (p.ingredientA === idA ? p.ingredientB : p.ingredientA)));
  const partnersB = new Set((db.pairingIndex.get(idB) || []).map((p) => (p.ingredientA === idB ? p.ingredientB : p.ingredientA)));
  const sharedPartners = [...partnersA].filter((id) => partnersB.has(id) && id !== idA && id !== idB);

  return {
    ingredientA: { id: idA, name: ingA.name, category: ingA.category },
    ingredientB: { id: idB, name: ingB.name, category: ingB.category },
    directOverlap: directPairing ? Math.round(directPairing.overlapScore * 100) : 0,
    sharedCompounds: shared.slice(0, 20).map((cid) => {
      const c = db.compoundMap.get(cid);
      return { id: cid, name: c?.name ?? cid, flavorNotes: c?.flavorProfile ?? [] };
    }),
    sharedCompoundCount: shared.length,
    sharedPairingPartnerCount: sharedPartners.length,
    sharedPairingPartners: sharedPartners.slice(0, 10).map((id) => {
      const i = db.ingredientMap.get(id);
      return { id, name: i?.name ?? id };
    }),
  };
}

export function findBridges(db: FlavorDatabase, idA: string, idB: string) {
  const pairingsA = new Map<string, Pairing>();
  for (const p of db.pairingIndex.get(idA) || []) {
    const otherId = p.ingredientA === idA ? p.ingredientB : p.ingredientA;
    pairingsA.set(otherId, p);
  }
  const pairingsB = new Map<string, Pairing>();
  for (const p of db.pairingIndex.get(idB) || []) {
    const otherId = p.ingredientA === idB ? p.ingredientB : p.ingredientA;
    pairingsB.set(otherId, p);
  }

  const bridges: { id: string; name: string; category: string; scoreWithA: number; scoreWithB: number; combined: number }[] = [];
  for (const [id, pA] of pairingsA) {
    if (id === idB) continue;
    const pB = pairingsB.get(id);
    if (!pB) continue;
    const ing = db.ingredientMap.get(id);
    if (!ing) continue;
    bridges.push({
      id,
      name: ing.name,
      category: ing.category,
      scoreWithA: Math.round(pA.overlapScore * 100),
      scoreWithB: Math.round(pB.overlapScore * 100),
      combined: Math.round((pA.overlapScore + pB.overlapScore) * 50),
    });
  }

  bridges.sort((a, b) => b.combined - a.combined);
  return bridges.slice(0, 5);
}

export function searchByCriteria(
  db: FlavorDatabase,
  criteria: { cuisine?: string; flavor?: string; category?: string; dietary?: string },
) {
  let results = db.ingredients;

  if (criteria.cuisine) {
    const c = criteria.cuisine.toLowerCase();
    results = results.filter((i) => i.cuisines.some((cu) => cu.toLowerCase().includes(c)));
  }
  if (criteria.flavor) {
    const f = criteria.flavor.toLowerCase();
    results = results.filter((i) => i.flavorProfile.some((fp) => fp.toLowerCase().includes(f)));
  }
  if (criteria.category) {
    const cat = criteria.category.toLowerCase();
    results = results.filter((i) => i.category.toLowerCase().includes(cat) || i.foodGroup.toLowerCase().includes(cat));
  }
  if (criteria.dietary) {
    const d = criteria.dietary.toLowerCase();
    results = results.filter((i) => {
      const flags = i.dietary;
      if (d === 'vegan') return flags.vegan;
      if (d === 'vegetarian') return flags.vegetarian;
      if (d.includes('gluten')) return flags.glutenFree;
      if (d.includes('dairy')) return flags.dairyFree;
      if (d.includes('nut')) return flags.nutFree;
      return true;
    });
  }

  return results.slice(0, 10).map((i) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    foodGroup: i.foodGroup,
    flavorProfile: i.flavorProfile.slice(0, 5),
    cuisines: i.cuisines.slice(0, 5),
    pairingCount: i.pairingCount,
  }));
}

export function getCompoundInfo(db: FlavorDatabase, nameOrId: string) {
  const c = db.compoundMap.get(nameOrId) ?? db.compoundByName.get(nameOrId.toLowerCase());
  if (!c) return null;
  const ingredientCount = db.ingredients.filter((i) => i.compoundIds.includes(c.id)).length;
  return { id: c.id, name: c.name, flavorNotes: c.flavorProfile, ingredientCount };
}

// ── Tool execution ──

export function executeToolCall(
  db: FlavorDatabase,
  toolName: string,
  input: Record<string, unknown>,
): string {
  switch (toolName) {
    case 'lookup_ingredient': {
      const ing = lookupIngredient(db, input.name as string);
      if (!ing) return JSON.stringify({ error: `No ingredient found matching "${input.name}"` });
      return JSON.stringify({
        id: ing.id,
        name: ing.name,
        category: ing.category,
        foodGroup: ing.foodGroup,
        flavorProfile: ing.flavorProfile,
        compoundCount: ing.compoundIds.length,
        pairingCount: ing.pairingCount,
        cuisines: ing.cuisines.slice(0, 8),
        description: ing.description,
        dietary: ing.dietary,
        recipePopularity: ing.recipePopularity,
      });
    }
    case 'get_top_pairings': {
      const results = getTopPairings(
        db,
        input.ingredientId as string,
        (input.limit as number) || 10,
        (input.sortBy as 'culinary' | 'overlap' | 'recipe' | 'surprising') || 'culinary',
      );
      return JSON.stringify(results);
    }
    case 'compare_ingredients': {
      const result = compareIngredients(db, input.idA as string, input.idB as string);
      if (!result) return JSON.stringify({ error: 'One or both ingredients not found' });
      return JSON.stringify(result);
    }
    case 'find_bridges': {
      const bridges = findBridges(db, input.idA as string, input.idB as string);
      return JSON.stringify(bridges);
    }
    case 'search_by_criteria': {
      const results = searchByCriteria(db, {
        cuisine: input.cuisine as string | undefined,
        flavor: input.flavor as string | undefined,
        category: input.category as string | undefined,
        dietary: input.dietary as string | undefined,
      });
      return JSON.stringify(results);
    }
    case 'get_compound_info': {
      const result = getCompoundInfo(db, input.nameOrId as string);
      if (!result) return JSON.stringify({ error: `No compound found matching "${input.nameOrId}"` });
      return JSON.stringify(result);
    }
    case 'discover_mysteries': {
      const pairingsToScan = input.ingredientId
        ? (db.pairingIndex.get(input.ingredientId as string) || [])
        : db.pairings;
      const limit = (input.limit as number) || 10;
      const seen = new Set<string>();
      const candidates: any[] = [];
      for (const p of pairingsToScan) {
        const rc = p.recipeCooccurrence ?? 0;
        if (rc <= 0.05 || p.overlapScore >= 0.25) continue;
        const key = [p.ingredientA, p.ingredientB].sort().join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        const ingA = db.ingredientMap.get(p.ingredientA);
        const ingB = db.ingredientMap.get(p.ingredientB);
        if (!ingA || !ingB) continue;
        candidates.push({
          idA: p.ingredientA, nameA: ingA.name,
          idB: p.ingredientB, nameB: ingB.name,
          overlapScore: Math.round(p.overlapScore * 100),
          recipeCooccurrence: Math.round(rc * 1000) / 1000,
          recipeCount: p.recipeCount ?? 0,
          mysteryGap: Math.round((rc - p.overlapScore) * 100),
        });
      }
      candidates.sort((a: any, b: any) => b.mysteryGap - a.mysteryGap);
      return JSON.stringify({ mysteries: candidates.slice(0, limit), totalFound: candidates.length });
    }
    default:
      return JSON.stringify({ error: `Unknown tool: ${toolName}` });
  }
}
