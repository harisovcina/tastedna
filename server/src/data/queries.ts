import type { FlavorDatabase } from './loader.js';
import type { Ingredient, Compound, Pairing } from '../types.js';

/** Fuzzy ingredient lookup by name */
export function lookupIngredient(db: FlavorDatabase, name: string): Ingredient | null {
  const q = name.trim().toLowerCase();
  // Exact match (including aliases)
  const exact = db.ingredientByName.get(q);
  if (exact) return exact;
  // Starts-with
  for (const ing of db.ingredients) {
    if (ing.name.toLowerCase().startsWith(q)) return ing;
  }
  // Contains
  for (const ing of db.ingredients) {
    if (ing.name.toLowerCase().includes(q)) return ing;
  }
  return null;
}

/** Compute unified culinary score for a pairing */
function culinaryScore(p: Pairing): number {
  const overlap = p.overlapScore;
  const recipe = p.recipeCooccurrence ?? 0;
  const traditional = p.traditionalScore ?? 0;
  // cuisineFrequency normalization would need max — approximate with raw score
  const cuisineTotal = Object.values(p.cuisineFrequency).reduce((s, v) => s + v, 0);
  const cuisineNorm = Math.min(cuisineTotal / 100, 1); // rough normalization
  return overlap * 0.25 + recipe * 0.30 + cuisineNorm * 0.20 + traditional * 0.25;
}

/** Top pairings for an ingredient */
export function getTopPairings(
  db: FlavorDatabase,
  ingredientId: string,
  limit = 10,
  sortBy: 'culinary' | 'overlap' | 'recipe' | 'traditional' | 'surprising' = 'culinary',
) {
  const pairings = db.pairingIndex.get(ingredientId) || [];
  const sorted = [...pairings].sort((a, b) => {
    switch (sortBy) {
      case 'overlap':
        return b.overlapScore - a.overlapScore;
      case 'recipe':
        return (b.recipeCount ?? 0) - (a.recipeCount ?? 0);
      case 'traditional':
        return (b.traditionalScore ?? b.overlapScore) - (a.traditionalScore ?? a.overlapScore);
      case 'surprising':
        // High overlap × low recipe evidence = undiscovered gems
        const sA = a.overlapScore * (1 - (a.recipeCooccurrence ?? 0));
        const sB = b.overlapScore * (1 - (b.recipeCooccurrence ?? 0));
        return sB - sA;
      case 'culinary':
      default:
        return culinaryScore(b) - culinaryScore(a);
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

/** Compare two ingredients */
export function compareIngredients(db: FlavorDatabase, idA: string, idB: string) {
  const ingA = db.ingredientMap.get(idA);
  const ingB = db.ingredientMap.get(idB);
  if (!ingA || !ingB) return null;

  // Direct pairing
  const directPairing = (db.pairingIndex.get(idA) || []).find(
    (p) => (p.ingredientA === idA && p.ingredientB === idB) || (p.ingredientA === idB && p.ingredientB === idA),
  );

  // Shared compounds
  const compoundsA = new Set(ingA.compoundIds);
  const compoundsB = new Set(ingB.compoundIds);
  const shared = [...compoundsA].filter((c) => compoundsB.has(c));

  // Shared pairing partners
  const partnersA = new Set((db.pairingIndex.get(idA) || []).map((p) => (p.ingredientA === idA ? p.ingredientB : p.ingredientA)));
  const partnersB = new Set((db.pairingIndex.get(idB) || []).map((p) => (p.ingredientA === idB ? p.ingredientB : p.ingredientA)));
  const sharedPartners = [...partnersA].filter((id) => partnersB.has(id) && id !== idA && id !== idB);

  // Recipe data
  const recipeCooc = directPairing?.recipeCooccurrence ?? 0;
  const recipeCount = directPairing?.recipeCount ?? 0;
  const source = directPairing?.source ?? 'none';

  // Mystery flag: strong recipe signal but weak compound overlap
  const isMystery = recipeCooc > 0.05 && (directPairing?.overlapScore ?? 0) < 0.15;

  return {
    ingredientA: {
      id: idA,
      name: ingA.name,
      category: ingA.category,
      recipePopularity: ingA.recipePopularity,
    },
    ingredientB: {
      id: idB,
      name: ingB.name,
      category: ingB.category,
      recipePopularity: ingB.recipePopularity,
    },
    directOverlap: directPairing ? Math.round(directPairing.overlapScore * 100) : 0,
    recipeCooccurrence: Math.round(recipeCooc * 1000) / 1000,
    recipeCount,
    source,
    isMystery,
    culinaryScore: directPairing ? Math.round(culinaryScore(directPairing) * 100) : 0,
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

/** Find bridge ingredients between two */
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

/** Search ingredients by criteria */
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
    recipePopularity: i.recipePopularity,
  }));
}

/** Get compound info */
export function getCompoundInfo(db: FlavorDatabase, nameOrId: string): { id: string; name: string; flavorNotes: string[]; ingredientCount: number } | null {
  const c = db.compoundMap.get(nameOrId) ?? db.compoundByName.get(nameOrId.toLowerCase());
  if (!c) return null;
  const ingredientCount = db.ingredients.filter((i) => i.compoundIds.includes(c.id)).length;
  return { id: c.id, name: c.name, flavorNotes: c.flavorProfile, ingredientCount };
}

/** Discover culinary mysteries — pairings where recipes say YES but compounds say WHY? */
export function discoverMysteries(
  db: FlavorDatabase,
  ingredientId?: string,
  limit = 10,
) {
  // Collect all pairings with recipe evidence
  const candidates: {
    idA: string; nameA: string; categoryA: string;
    idB: string; nameB: string; categoryB: string;
    overlapScore: number;
    recipeCooccurrence: number;
    recipeCount: number;
    mysteryGap: number; // how much recipe evidence exceeds compound evidence
    source: string;
  }[] = [];

  const seen = new Set<string>();

  const pairingsToScan = ingredientId
    ? (db.pairingIndex.get(ingredientId) || [])
    : db.pairings;

  for (const p of pairingsToScan) {
    const rc = p.recipeCooccurrence ?? 0;
    if (rc <= 0.05) continue; // needs meaningful recipe evidence
    if (p.overlapScore >= 0.25) continue; // not a mystery if compounds already explain it

    const key = [p.ingredientA, p.ingredientB].sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);

    const ingA = db.ingredientMap.get(p.ingredientA);
    const ingB = db.ingredientMap.get(p.ingredientB);
    if (!ingA || !ingB) continue;

    // Mystery gap: how much more the recipe evidence is vs compound evidence
    const mysteryGap = rc - p.overlapScore;

    candidates.push({
      idA: p.ingredientA,
      nameA: ingA.name,
      categoryA: ingA.category,
      idB: p.ingredientB,
      nameB: ingB.name,
      categoryB: ingB.category,
      overlapScore: Math.round(p.overlapScore * 100),
      recipeCooccurrence: Math.round(rc * 1000) / 1000,
      recipeCount: p.recipeCount ?? 0,
      mysteryGap: Math.round(mysteryGap * 100),
      source: p.source ?? 'compound',
    });
  }

  // Sort by mystery gap descending (biggest gap = most interesting)
  candidates.sort((a, b) => b.mysteryGap - a.mysteryGap);

  return {
    mysteries: candidates.slice(0, limit),
    totalFound: candidates.length,
    explanation: 'These pairings have strong recipe evidence (cooks use them together frequently) but low compound overlap (chemistry alone cannot explain why). The "mysteryGap" measures how much the real-world evidence exceeds the molecular prediction. Possible explanations: textural contrast, flavor balance (sweet/salty/acid/fat), umami synergy, Maillard bridging during cooking, aromatic sequencing, or deep cultural wisdom.',
  };
}
