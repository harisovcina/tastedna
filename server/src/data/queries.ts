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

/** Top pairings for an ingredient */
export function getTopPairings(
  db: FlavorDatabase,
  ingredientId: string,
  limit = 10,
  sortBy: 'overlap' | 'traditional' = 'overlap',
) {
  const pairings = db.pairingIndex.get(ingredientId) || [];
  const sorted = [...pairings].sort((a, b) => {
    if (sortBy === 'traditional') return (b.traditionalScore ?? b.overlapScore) - (a.traditionalScore ?? a.overlapScore);
    return b.overlapScore - a.overlapScore;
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
  }));
}

/** Get compound info */
export function getCompoundInfo(db: FlavorDatabase, nameOrId: string): { id: string; name: string; flavorNotes: string[]; ingredientCount: number } | null {
  const c = db.compoundMap.get(nameOrId) ?? db.compoundByName.get(nameOrId.toLowerCase());
  if (!c) return null;
  const ingredientCount = db.ingredients.filter((i) => i.compoundIds.includes(c.id)).length;
  return { id: c.id, name: c.name, flavorNotes: c.flavorProfile, ingredientCount };
}
