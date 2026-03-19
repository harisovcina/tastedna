import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Search, X, Sparkles, ArrowRight, FlaskConical } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import type { Ingredient, Pairing, PairingIndexEntry } from '../../types/flavor';
import { getFoodGroup } from '../../utils/foodGroups';
import { groupColor } from '../../utils/colors';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { getTraditionalScore } from '../../utils/traditionalPairings';
// ── Fuzzy matching for ingredient search ──

function fuzzyMatch(query: string, name: string): boolean {
  const q = query.toLowerCase();
  const n = name.toLowerCase();
  if (n.includes(q)) return true;
  let qi = 0;
  for (let ni = 0; ni < n.length && qi < q.length; ni++) {
    if (n[ni] === q[qi]) qi++;
  }
  return qi === q.length;
}

function matchScore(query: string, name: string): number {
  const q = query.toLowerCase();
  const n = name.toLowerCase();
  if (n === q) return 100;
  if (n.startsWith(q)) return 90;
  if (n.includes(q)) return 80;
  return 50;
}

// ── Smart query engine ──

interface QueryResult {
  type: 'pairings' | 'bridge' | 'compare' | 'search' | 'classic' | 'surprising' | 'cuisine' | 'flavor' | 'versatile' | 'substitute' | 'info';
  title: string;
  description: string;
  ingredients: { ingredient: Ingredient; score?: number; detail?: string }[];
  sourceIngredient?: Ingredient;
}

const PAIRING_PATTERNS = [
  /what (?:goes|pairs?|works?) (?:well )?with (.+?)[\?\.]?$/i,
  /(?:pair|combine|match) (?:with )?(.+?)[\?\.]?$/i,
  /(.+?) pairings?[\?\.]?$/i,
  /what (?:can i|to) (?:use|pair|cook|make) with (.+?)[\?\.]?$/i,
  /suggest (?:something|ingredients?) for (.+?)[\?\.]?$/i,
  /(.+?) goes well with what[\?\.]?$/i,
];

const BRIDGE_PATTERNS = [
  /(?:bridge|connect|link) (.+?) (?:and|with|to) (.+?)[\?\.]?$/i,
  /what connects (.+?) (?:and|to) (.+?)[\?\.]?$/i,
];

const COMPARE_PATTERNS = [
  /(?:compare) (.+?) (?:and|with|to|vs\.?) (.+?)[\?\.]?$/i,
  /(.+?) vs\.? (.+?)[\?\.]?$/i,
  /(.+?) (?:and|&) (.+?)[\?\.]?$/i,
];

function findIngredient(name: string, ingredients: Ingredient[]): Ingredient | null {
  const q = name.trim().toLowerCase();
  return ingredients.find((i) => i.name.toLowerCase() === q)
    ?? ingredients.find((i) => i.name.toLowerCase().startsWith(q))
    ?? ingredients.find((i) => i.name.toLowerCase().includes(q))
    ?? null;
}

// ── New query patterns ──

const CLASSIC_PATTERNS = [
  /(?:show|find|list|get)(?: me)? classic (?:pairings?|combos?|combinations?)/i,
  /classic (?:pairings?|combos?|combinations?)/i,
  /traditional (?:pairings?|combos?|combinations?)/i,
  /best (?:known )?(?:pairings?|combos?|combinations?)/i,
  /iconic (?:pairings?|combos?|combinations?)/i,
  /famous (?:pairings?|combos?|combinations?)/i,
];

const SURPRISING_PATTERNS = [
  /(?:show|find|list|get)(?: me)? surprising (?:pairings?|combos?|combinations?)/i,
  /surprising (?:pairings?|combos?|combinations?)/i,
  /unexpected (?:pairings?|combos?|combinations?)/i,
  /unusual (?:pairings?|combos?|combinations?)/i,
  /weird (?:pairings?|combos?|combinations?)/i,
  /strange (?:pairings?|combos?|combinations?)/i,
];

const SUBSTITUTE_PATTERNS = [
  /(?:substitute|replacement|alternative|replace|swap|instead of)(?: for)? (.+?)[\?\.]?$/i,
  /what (?:can i|to) (?:use|substitute) (?:for|instead of) (.+?)[\?\.]?$/i,
  /(.+?) (?:substitute|replacement|alternative)s?[\?\.]?$/i,
];

const CUISINE_PATTERNS = [
  /(\w+) (?:ingredients?|foods?|cuisine)/i,
  /(?:ingredients?|foods?) (?:from|in|used in) (\w+)(?: cuisine| cooking)?/i,
  /(?:show|find|list)(?: me)? (\w+) (?:ingredients?|foods?)/i,
  /what(?:'s| is) used in (\w+)(?: cuisine| cooking| food)?/i,
];

const FLAVOR_PATTERNS = [
  /(\w+) (?:ingredients?|foods?|flavou?rs?)/i,
  /(?:ingredients?|foods?) (?:that are|with) (\w+)(?: flavou?r| taste| notes?)?/i,
  /(?:show|find|list)(?: me)? (?:something |ingredients? )?(\w+)/i,
];

const VERSATILE_PATTERNS = [
  /most (?:versatile|popular|connected|used)/i,
  /(?:which|what) (?:ingredient|food)s? (?:has|have|pairs? with) the most/i,
  /top ingredients?/i,
];

const FLAVOR_WORDS = ['sweet', 'bitter', 'sour', 'salty', 'umami', 'spicy', 'smoky', 'nutty', 'fruity', 'floral', 'earthy', 'woody', 'herbal', 'pungent', 'creamy', 'citrus', 'green', 'roasted', 'savory', 'minty'];

const INFO_PATTERNS: [RegExp, string][] = [
  [/what (?:is|are) (?:a )?compounds?/i, 'Compounds are volatile chemical molecules that give ingredients their distinct flavors and aromas. Each ingredient contains dozens to hundreds of compounds — when two ingredients share many compounds, they tend to taste great together.'],
  [/how does (?:this|it|the (?:graph|app|tool)) work/i, 'TasteDNA maps 936 ingredients by their shared flavor compounds. The chord diagram shows connections between ingredients — thicker ribbons mean more shared compounds. Click any ingredient to explore its pairings, compounds, and recipes.'],
  [/what (?:is|does) (?:overlap|overlap score)/i, 'Overlap score (0–100%) measures how many flavor compounds two ingredients share using the Jaccard similarity index. Higher overlap means more shared chemistry — these pairings tend to create harmony on the palate.'],
  [/what (?:is|are) (?:harmony|harmonies)/i, 'Harmony pairings share 30%+ of their flavor compounds. They create familiar, comforting flavor combinations — like tomato & basil or chocolate & coffee.'],
  [/what (?:is|are) (?:contrast|contrasts|contrasting)/i, 'Contrasting pairings share less than 15% of compounds. They create exciting tension — each ingredient brings something completely different, like blue cheese & honey.'],
  [/what (?:is|are) (?:bridge|bridges|bridging)/i, 'Bridge ingredients share 15–30% of compounds with each partner, acting as a flavor link between two otherwise unrelated ingredients. Great for building complex dishes.'],
];

function buildClassicResult(
  pairings: PairingIndexEntry[],
  ingredientMap: Map<string, Ingredient>,
): QueryResult {
  // Deduplicate by keeping only the top pairing per ingredient
  const seen = new Set<string>();
  const classics = [...pairings]
    .sort((a, b) => (b.t ?? 0) - (a.t ?? 0))
    .reduce<{ p: PairingIndexEntry; a: Ingredient; b: Ingredient }[]>((acc, p) => {
      if (acc.length >= 10) return acc;
      const a = ingredientMap.get(p.a);
      const b = ingredientMap.get(p.b);
      if (!a || !b) return acc;
      const key = [a.name, b.name].sort().join('|');
      if (seen.has(key)) return acc;
      seen.add(key);
      acc.push({ p, a, b });
      return acc;
    }, []);

  return {
    type: 'classic',
    title: 'Classic pairings',
    description: `Top ${classics.length} flavor combinations ranked by tradition, cuisine co-occurrence, and compound chemistry.`,
    ingredients: classics.map(({ p, a, b }) => ({
      ingredient: a,
      score: Math.round((p.t ?? 0) * 100),
      detail: `with ${b.name}`,
    })),
  };
}

function buildSurprisingResult(
  pairings: PairingIndexEntry[],
  ingredientMap: Map<string, Ingredient>,
): QueryResult {
  const surprising = pairings
    .filter((p) => {
      const a = ingredientMap.get(p.a);
      const b = ingredientMap.get(p.b);
      if (!a || !b) return false;
      const diffGroup = getFoodGroup(a.category).groupId !== getFoodGroup(b.category).groupId;
      return diffGroup && p.s >= 0.6 && (p.t ?? 0) < 0.45;
    })
    .sort((a, b) => b.s - a.s)
    .slice(0, 10);

  return {
    type: 'surprising',
    title: 'Surprising pairings',
    description: `${surprising.length} unexpected combinations with strong chemical backing.`,
    ingredients: surprising.map((p) => {
      const a = ingredientMap.get(p.a);
      const b = ingredientMap.get(p.b);
      if (!a || !b) return null;
      return {
        ingredient: a,
        score: Math.round(p.s * 100),
        detail: `with ${b.name}`,
      };
    }).filter(Boolean) as QueryResult['ingredients'],
  };
}

function buildSubstituteResult(
  ing: Ingredient,
  _ingredients: Ingredient[],
  pairingIndex: Map<string, PairingIndexEntry[]>,
  ingredientMap: Map<string, Ingredient>,
): QueryResult {
  const pairings = pairingIndex.get(ing.id) || [];
  const subs = pairings
    .map((p) => {
      const otherId = p.a === ing.id ? p.b : p.a;
      const other = ingredientMap.get(otherId);
      if (!other || other.category !== ing.category) return null;
      return { ingredient: other, score: p.s };
    })
    .filter(Boolean)
    .sort((a, b) => b!.score - a!.score)
    .slice(0, 8) as { ingredient: Ingredient; score: number }[];

  return {
    type: 'substitute',
    title: `Substitutes for ${ing.name}`,
    description: subs.length > 0
      ? `${subs.length} ingredients with similar flavor chemistry (same category: ${ing.category}).`
      : `No close substitutes found in the same category.`,
    sourceIngredient: ing,
    ingredients: subs.map((s) => ({
      ingredient: s.ingredient,
      score: Math.round(s.score * 100),
      detail: `${Math.round(s.score * 100)}% compound overlap`,
    })),
  };
}

function buildCuisineResult(
  cuisineName: string,
  ingredients: Ingredient[],
): QueryResult | null {
  const norm = cuisineName.toLowerCase();
  const matches = ingredients
    .filter((i) => i.cuisines.some((c) => c.toLowerCase().includes(norm)))
    .slice(0, 10);

  if (matches.length === 0) return null;

  return {
    type: 'cuisine',
    title: `${cuisineName.charAt(0).toUpperCase() + cuisineName.slice(1)} ingredients`,
    description: `${matches.length} ingredients commonly used in ${cuisineName} cuisine.`,
    ingredients: matches.map((i) => ({
      ingredient: i,
      detail: i.category,
    })),
  };
}

function buildFlavorResult(
  flavorName: string,
  ingredients: Ingredient[],
): QueryResult | null {
  const norm = flavorName.toLowerCase();
  if (!FLAVOR_WORDS.some((f) => f.includes(norm) || norm.includes(f))) return null;

  const matches = ingredients
    .filter((i) => i.flavorProfile.some((fp) => fp.toLowerCase().includes(norm)))
    .slice(0, 10);

  if (matches.length === 0) return null;

  return {
    type: 'flavor',
    title: `${flavorName.charAt(0).toUpperCase() + flavorName.slice(1)} ingredients`,
    description: `${matches.length} ingredients with ${flavorName} flavor notes.`,
    ingredients: matches.map((i) => ({
      ingredient: i,
      detail: i.flavorProfile.slice(0, 3).join(', '),
    })),
  };
}

function buildVersatileResult(
  ingredients: Ingredient[],
): QueryResult {
  const sorted = [...ingredients].sort((a, b) => b.pairingCount - a.pairingCount).slice(0, 10);
  return {
    type: 'versatile',
    title: 'Most versatile ingredients',
    description: 'The ingredients that pair well with the most other ingredients.',
    ingredients: sorted.map((i) => ({
      ingredient: i,
      score: i.pairingCount,
      detail: `${i.pairingCount} pairings`,
    })),
  };
}

function processQuery(
  query: string,
  ingredients: Ingredient[],
  pairingIndex: Map<string, PairingIndexEntry[]>,
  ingredientMap: Map<string, Ingredient>,
  pairings: PairingIndexEntry[],
  fetchedPairings: Map<string, Pairing[]>,
): QueryResult | null {
  const q = query.trim();
  if (q.length < 2) return null;

  // Info / educational questions
  for (const [pattern, answer] of INFO_PATTERNS) {
    if (pattern.test(q)) {
      return {
        type: 'info',
        title: 'Good question!',
        description: answer,
        ingredients: [],
      };
    }
  }

  // Classic pairings
  for (const pattern of CLASSIC_PATTERNS) {
    if (pattern.test(q)) return buildClassicResult(pairings, ingredientMap);
  }

  // Surprising pairings
  for (const pattern of SURPRISING_PATTERNS) {
    if (pattern.test(q)) return buildSurprisingResult(pairings, ingredientMap);
  }

  // Substitutes
  for (const pattern of SUBSTITUTE_PATTERNS) {
    const match = q.match(pattern);
    if (match) {
      const name = match[1];
      const ing = findIngredient(name, ingredients);
      if (ing) {
        const apiPairings = fetchedPairings.get(ing.id);
        if (apiPairings) return buildSubstituteResultFromApi(ing, apiPairings, ingredientMap);
        return buildSubstituteResult(ing, ingredients, pairingIndex, ingredientMap);
      }
    }
  }

  // Versatile / top
  for (const pattern of VERSATILE_PATTERNS) {
    if (pattern.test(q)) return buildVersatileResult(ingredients);
  }

  // Check pairing patterns
  for (const pattern of PAIRING_PATTERNS) {
    const match = q.match(pattern);
    if (match) {
      const name = match[match.length === 3 ? 2 : 1];
      const ing = findIngredient(name, ingredients);
      if (ing) {
        const apiPairings = fetchedPairings.get(ing.id);
        if (apiPairings) return buildPairingResultFromApi(ing, apiPairings, ingredientMap);
        return buildPairingResult(ing, pairingIndex, ingredientMap);
      }
    }
  }

  // Check bridge patterns
  for (const pattern of BRIDGE_PATTERNS) {
    const match = q.match(pattern);
    if (match) {
      const ingA = findIngredient(match[1], ingredients);
      const ingB = findIngredient(match[2], ingredients);
      if (ingA && ingB) return buildBridgeResult(ingA, ingB, ingredients, pairingIndex, ingredientMap);
    }
  }

  // Check compare patterns
  for (const pattern of COMPARE_PATTERNS) {
    const match = q.match(pattern);
    if (match) {
      const ingA = findIngredient(match[1], ingredients);
      const ingB = findIngredient(match[2], ingredients);
      if (ingA && ingB) return buildCompareResult(ingA, ingB, pairingIndex, ingredientMap);
    }
  }

  // Cuisine query (e.g. "italian ingredients")
  for (const pattern of CUISINE_PATTERNS) {
    const match = q.match(pattern);
    if (match) {
      const name = match[1];
      const result = buildCuisineResult(name, ingredients);
      if (result) return result;
    }
  }

  // Flavor query (e.g. "sweet ingredients", "something spicy")
  for (const pattern of FLAVOR_PATTERNS) {
    const match = q.match(pattern);
    if (match) {
      const name = match[1];
      const result = buildFlavorResult(name, ingredients);
      if (result) return result;
    }
  }

  // Fallback: try to find an ingredient directly and show pairings
  const directMatch = findIngredient(q, ingredients);
  if (directMatch) {
    const apiPairings = fetchedPairings.get(directMatch.id);
    if (apiPairings) return buildPairingResultFromApi(directMatch, apiPairings, ingredientMap);
    return buildPairingResult(directMatch, pairingIndex, ingredientMap);
  }

  return null;
}

function buildPairingResult(
  ing: Ingredient,
  pairingIndex: Map<string, PairingIndexEntry[]>,
  ingredientMap: Map<string, Ingredient>,
): QueryResult {
  const pairings = pairingIndex.get(ing.id) || [];
  const sorted = [...pairings].sort((a, b) => b.s - a.s);
  const top = sorted.slice(0, 10);

  return {
    type: 'pairings',
    title: `Best pairings for ${ing.name}`,
    description: `${ing.name} has ${pairings.length} pairings. Here are the strongest matches based on shared flavor compounds.`,
    sourceIngredient: ing,
    ingredients: top.map((p) => {
      const otherId = p.a === ing.id ? p.b : p.a;
      const other = ingredientMap.get(otherId)!;
      return {
        ingredient: other,
        score: Math.round(p.s * 100),
        detail: `${p.n} shared compounds`,
      };
    }).filter((r) => r.ingredient),
  };
}

/** Build pairing results from full API data — matches the panel's filtering and scoring */
function buildPairingResultFromApi(
  ing: Ingredient,
  pairings: Pairing[],
  ingredientMap: Map<string, Ingredient>,
): QueryResult {
  const selfGroup = getFoodGroup(ing.category).groupId;

  // Max cuisine frequency for normalization
  let maxCuisineFreq = 0;
  for (const p of pairings) {
    let sum = 0;
    for (const freq of Object.values(p.cuisineFrequency)) sum += freq;
    if (sum > maxCuisineFreq) maxCuisineFreq = sum;
  }

  const scored: { ingredient: Ingredient; culinaryScore: number; sharedCount: number }[] = [];

  for (const p of pairings) {
    const otherId = p.ingredientA === ing.id ? p.ingredientB : p.ingredientA;
    const other = ingredientMap.get(otherId);
    if (!other) continue;

    // Filter out same food-group pairings (same as panel)
    if (getFoodGroup(other.category).groupId === selfGroup) continue;

    const tScore = getTraditionalScore(ing.name, other.name);
    let cuisineFreq = 0;
    for (const freq of Object.values(p.cuisineFrequency)) cuisineFreq += freq;
    const cuisineFreqNorm = maxCuisineFreq > 0 ? cuisineFreq / maxCuisineFreq : 0;

    // Blended culinary score (same weights as panel)
    const culinaryScore = (tScore * 0.5) + (cuisineFreqNorm * 0.3) + (p.overlapScore * 0.2);

    scored.push({ ingredient: other, culinaryScore, sharedCount: p.sharedCompounds.length });
  }

  scored.sort((a, b) => b.culinaryScore - a.culinaryScore);
  const top = scored.slice(0, 10);

  return {
    type: 'pairings',
    title: `Best pairings for ${ing.name}`,
    description: `${ing.name} has ${scored.length} pairings. Here are the strongest matches by flavor chemistry and culinary tradition.`,
    sourceIngredient: ing,
    ingredients: top.map((r) => ({
      ingredient: r.ingredient,
      score: Math.round(r.culinaryScore * 100),
      detail: `${r.sharedCount} shared compounds`,
    })),
  };
}

/** Build substitute results from full API data */
function buildSubstituteResultFromApi(
  ing: Ingredient,
  pairings: Pairing[],
  ingredientMap: Map<string, Ingredient>,
): QueryResult {
  const subs = pairings
    .map((p) => {
      const otherId = p.ingredientA === ing.id ? p.ingredientB : p.ingredientA;
      const other = ingredientMap.get(otherId);
      if (!other || other.category !== ing.category) return null;
      return { ingredient: other, score: p.overlapScore };
    })
    .filter(Boolean)
    .sort((a, b) => b!.score - a!.score)
    .slice(0, 8) as { ingredient: Ingredient; score: number }[];

  return {
    type: 'substitute',
    title: `Substitutes for ${ing.name}`,
    description: subs.length > 0
      ? `${subs.length} ingredients with similar flavor chemistry (same category: ${ing.category}).`
      : `No close substitutes found in the same category.`,
    sourceIngredient: ing,
    ingredients: subs.map((s) => ({
      ingredient: s.ingredient,
      score: Math.round(s.score * 100),
      detail: `${Math.round(s.score * 100)}% compound overlap`,
    })),
  };
}

function buildBridgeResult(
  ingA: Ingredient,
  ingB: Ingredient,
  _allIngredients: Ingredient[],
  pairingIndex: Map<string, PairingIndexEntry[]>,
  ingredientMap: Map<string, Ingredient>,
): QueryResult {
  const pairingsA = new Map<string, PairingIndexEntry>();
  for (const p of pairingIndex.get(ingA.id) || []) {
    const otherId = p.a === ingA.id ? p.b : p.a;
    pairingsA.set(otherId, p);
  }
  const pairingsB = new Map<string, PairingIndexEntry>();
  for (const p of pairingIndex.get(ingB.id) || []) {
    const otherId = p.a === ingB.id ? p.b : p.a;
    pairingsB.set(otherId, p);
  }

  // Find ingredients that pair with BOTH
  const bridges: { ingredient: Ingredient; scoreA: number; scoreB: number; combined: number }[] = [];
  for (const [id, pA] of pairingsA) {
    const pB = pairingsB.get(id);
    if (pB && id !== ingB.id) {
      const other = ingredientMap.get(id);
      if (other) {
        bridges.push({
          ingredient: other,
          scoreA: pA.s,
          scoreB: pB.s,
          combined: pA.s + pB.s,
        });
      }
    }
  }

  bridges.sort((a, b) => b.combined - a.combined);

  return {
    type: 'bridge',
    title: `Bridges between ${ingA.name} & ${ingB.name}`,
    description: bridges.length > 0
      ? `Found ${bridges.length} ingredients that connect ${ingA.name} and ${ingB.name} through shared compounds.`
      : `No bridge ingredients found between ${ingA.name} and ${ingB.name}.`,
    ingredients: bridges.slice(0, 8).map((b) => ({
      ingredient: b.ingredient,
      score: Math.round(b.combined * 50),
      detail: `Pairs with both`,
    })),
  };
}

function buildCompareResult(
  ingA: Ingredient,
  ingB: Ingredient,
  pairingIndex: Map<string, PairingIndexEntry[]>,
  ingredientMap: Map<string, Ingredient>,
): QueryResult {
  const pairingsA = new Set<string>();
  for (const p of pairingIndex.get(ingA.id) || []) {
    pairingsA.add(p.a === ingA.id ? p.b : p.a);
  }
  const pairingsB = new Set<string>();
  for (const p of pairingIndex.get(ingB.id) || []) {
    pairingsB.add(p.a === ingB.id ? p.b : p.a);
  }

  // Shared pairings — ingredients that pair with both
  const shared: Ingredient[] = [];
  for (const id of pairingsA) {
    if (pairingsB.has(id)) {
      const ing = ingredientMap.get(id);
      if (ing) shared.push(ing);
    }
  }

  return {
    type: 'compare',
    title: `${ingA.name} vs ${ingB.name}`,
    description: `${ingA.name} has ${pairingsA.size} pairings, ${ingB.name} has ${pairingsB.size}. They share ${shared.length} common pairings.`,
    ingredients: shared.slice(0, 10).map((ing) => ({
      ingredient: ing,
      detail: 'Pairs with both',
    })),
  };
}

// ── Suggested queries ──

const SUGGESTIONS = [
  'Show me classic pairings',
  'What goes well with lemon?',
  'Substitute for butter',
  'Italian ingredients',
  'Sweet ingredients',
  'Most versatile ingredients',
];

// ── Select Card ──

function IngredientSelectCard({
  ingredient,
  onSelect,
}: {
  ingredient: Ingredient;
  onSelect: () => void;
}) {
  const [imgError, setImgError] = useState(false);
  const fg = getFoodGroup(ingredient.category);
  const color = groupColor(fg.groupId);
  const imageUrl = getIngredientImageUrl(ingredient.name);

  return (
    <button
      onClick={onSelect}
      className="w-full flex items-center gap-3 p-3 rounded-xl bg-[var(--hover-bg)] border border-[var(--border)] hover:border-[var(--fg-muted)] transition-colors text-left group"
    >
      <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-[var(--border-light)]">
        {!imgError ? (
          <img
            src={imageUrl}
            alt={ingredient.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-base font-bold bg-[#f3f4f6]"
            style={{ color }}
          >
            {ingredient.name[0]?.toUpperCase()}
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-semibold text-[var(--fg)] truncate">
          {ingredient.name}
        </div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
          <span className="text-[11px] text-[var(--fg-dim)] truncate">{fg.groupName}</span>
        </div>
      </div>

      <div className="shrink-0 flex items-center gap-2">
        <AddToLabButton ingredientId={ingredient.id} />
        <div
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--fg)] text-white text-[11px] font-semibold group-hover:bg-[#111] transition-colors"
        >
          <ArrowRight size={12} />
          Select
        </div>
      </div>
    </button>
  );
}

/** Small "Add to Flavor Lab" icon button with CSS hover tooltip */
function AddToLabButton({ ingredientId }: { ingredientId: string }) {
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const inLab = comparisonSet.has(ingredientId);

  return (
    <div className="relative group/lab shrink-0">
      <button
        onClick={(e) => { e.stopPropagation(); addToComparison(ingredientId); }}
        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
          inLab
            ? 'bg-emerald-100 text-emerald-600'
            : 'text-[var(--fg-dim)] hover:bg-[var(--hover-bg)] hover:text-[var(--fg)]'
        }`}
      >
        <FlaskConical size={13} />
      </button>
      <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-md bg-[var(--fg)] text-white text-[11px] font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover/lab:opacity-100 transition-opacity z-50 shadow-lg">
        {inLab ? 'In Flavor Lab' : 'Add to Flavor Lab'}
      </span>
    </div>
  );
}

// ── Component ──

interface Props {
  panelOpen: boolean;
}

export function SearchBar({ panelOpen: _panelOpen }: Props) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const ingredients = useFlavorStore((s) => s.ingredients);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const pairingLookup = useFlavorStore((s) => s.pairingLookup);
  const allPairings = useFlavorStore((s) => s.pairingIndex);
  const selectedIngredients = useFlavorStore((s) => s.selectedIngredients);
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const introAnimDone = useFlavorStore((s) => s.introAnimDone);
  const fetchPairingsFor = useFlavorStore((s) => s.fetchPairingsFor);
  const fetchedPairings = useFlavorStore((s) => s.fetchedPairings);

  // Show after intro animation completes (no auto-focus — chat opens first)
  useEffect(() => {
    if (!introAnimDone) return;
    const timer = setTimeout(() => setVisible(true), 100);
    return () => clearTimeout(timer);
  }, [introAnimDone]);

  // Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuery('');
        setFocused(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Detect which ingredient needs full pairings for the current query
  const pairingTargetId = useMemo(() => {
    const q = query.trim();
    if (q.length < 2) return null;

    // Check pairing patterns
    for (const pattern of PAIRING_PATTERNS) {
      const match = q.match(pattern);
      if (match) {
        const name = match[match.length === 3 ? 2 : 1];
        const ing = findIngredient(name, ingredients);
        if (ing) return ing.id;
      }
    }

    // Check substitute patterns
    for (const pattern of SUBSTITUTE_PATTERNS) {
      const match = q.match(pattern);
      if (match) {
        const ing = findIngredient(match[1], ingredients);
        if (ing) return ing.id;
      }
    }

    // Direct ingredient match
    const direct = findIngredient(q, ingredients);
    if (direct) return direct.id;

    return null;
  }, [query, ingredients]);

  // Fetch full pairings for target ingredient (consistent with panel)
  const [pairingLoading, setPairingLoading] = useState(false);
  useEffect(() => {
    if (!pairingTargetId) { setPairingLoading(false); return; }
    if (fetchedPairings.has(pairingTargetId)) { setPairingLoading(false); return; }
    setPairingLoading(true);
    fetchPairingsFor(pairingTargetId).finally(() => setPairingLoading(false));
  }, [pairingTargetId, fetchedPairings, fetchPairingsFor]);

  // Click outside to deactivate (capture phase so D3 stopPropagation can't block it)
  useEffect(() => {
    if (!focused) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setFocused(false);
        setQuery('');
        inputRef.current?.blur();
      }
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    return () => window.removeEventListener('pointerdown', handlePointerDown, true);
  }, [focused]);

  // Smart query result — uses full API pairings when available for consistency with panel
  const aiResult = useMemo(() => {
    return processQuery(query, ingredients, pairingLookup, ingredientMap, allPairings, fetchedPairings);
  }, [query, ingredients, pairingLookup, ingredientMap, allPairings, fetchedPairings]);

  // Fallback ingredient search
  const searchResults = useMemo(() => {
    if (query.length < 1 || aiResult) return [];
    return ingredients
      .filter((i) => fuzzyMatch(query, i.name))
      .sort((a, b) => matchScore(query, b.name) - matchScore(query, a.name))
      .slice(0, 8);
  }, [query, ingredients, aiResult]);

  const hasResults = !!(aiResult || searchResults.length > 0);
  const showDropdown = focused && (hasResults || (query.length === 0));

  const handleSelect = useCallback((ingredient: Ingredient) => {
    selectIngredient(ingredient.id);
    setQuery('');
    inputRef.current?.blur();
    setFocused(false);
  }, [selectIngredient]);

  const handleSuggestion = useCallback((suggestion: string) => {
    setQuery(suggestion);
    inputRef.current?.focus();
  }, []);

  // Reset active index when results change
  useEffect(() => { setActiveIndex(-1); }, [query, aiResult, searchResults.length]);

  // Build navigable items list for keyboard nav
  const navItems = useMemo(() => {
    if (aiResult) {
      return aiResult.ingredients.map((r) => ({ type: 'ingredient' as const, data: r.ingredient }));
    }
    if (searchResults.length > 0) {
      return searchResults.map((r) => ({ type: 'ingredient' as const, data: r }));
    }
    return [];
  }, [aiResult, searchResults]);

  // Keyboard navigation handler
  const handleInputKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!showDropdown || navItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, navItems.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, -1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      const item = navItems[activeIndex];
      handleSelect(item.data as Ingredient);
    }
  }, [showDropdown, navItems, activeIndex, handleSelect]);

  return (
    <div
      ref={wrapperRef}
      className="fixed top-5 left-1/2 z-50 transition-all duration-700 ease-out"
      style={{
        opacity: visible ? 1 : 0,
        transform: `translateX(-50%) translateY(${visible ? '0' : '-12px'})`,
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
        <div className="relative w-[min(380px,calc(100vw-32px))]">
          {/* Input bar */}
          <div
            className={`relative flex items-center rounded-2xl shadow-md transition-all duration-200 ${
              focused
                ? 'bg-white ring-2 ring-blue-400/50 shadow-blue-100/50 shadow-lg'
                : 'bg-white/80 backdrop-blur-md border border-[var(--border)]'
            }`}
          >
            <div className="ml-3.5 shrink-0">
              {focused ? (
                <Sparkles size={16} className="text-blue-500" />
              ) : (
                <Search size={16} className="text-[var(--fg-dim)]" />
              )}
            </div>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onKeyDown={handleInputKeyDown}
              placeholder={focused ? 'Try "what goes well with lemon?"' : 'Search ingredients...'}
              role="combobox"
              aria-expanded={showDropdown}
              aria-autocomplete="list"
              className="flex-1 bg-transparent px-3 py-3 text-[13px] text-[var(--fg)]
                         placeholder-[var(--fg-dim)] outline-none! ring-0! border-none!"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="mr-1 p-1.5 rounded-full text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
              >
                <X size={14} />
              </button>
            )}
            {focused && (
              <span className="mr-2.5 shrink-0 text-[var(--fg-dim)] text-[11px] font-medium pointer-events-none">
                esc
              </span>
            )}
          </div>

          {/* Dropdown */}
          {showDropdown && (
            <div className="absolute z-50 w-full mt-2 bg-white rounded-2xl shadow-xl border border-[var(--border-light)] overflow-hidden">

              {/* No query — show suggestions */}
              {query.length === 0 && (
                <div className="p-3">
                  <p className="text-[11px] font-medium text-[var(--fg-dim)] uppercase tracking-wider mb-2 px-1">Try asking</p>
                  <div className="space-y-1">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => handleSuggestion(s)}
                        className="w-full text-left px-3 py-2 rounded-lg text-[13px] text-[var(--fg-muted)]
                                   hover:bg-[var(--hover-bg)] hover:text-[var(--fg)] transition-colors
                                   flex items-center gap-2"
                      >
                        <Sparkles size={12} className="text-blue-400 shrink-0" />
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Loading indicator while fetching full pairings */}
              {pairingLoading && !aiResult && pairingTargetId && (
                <div className="p-4 flex items-center justify-center gap-2">
                  <div className="w-3.5 h-3.5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                  <span className="text-[12px] text-[var(--fg-muted)]">Loading pairings…</span>
                </div>
              )}

              {/* AI result */}
              {aiResult && (
                <div className="p-3">
                  {/* Select card at top */}
                  {aiResult.sourceIngredient && (
                    <div className="mb-3">
                      <IngredientSelectCard
                        ingredient={aiResult.sourceIngredient}
                        onSelect={() => handleSelect(aiResult.sourceIngredient!)}
                      />
                    </div>
                  )}

                  {/* Best pairings section */}
                  {aiResult.ingredients.length > 0 && (
                    <>
                      <div className="flex items-center gap-2 mb-2 px-1">
                        <Sparkles size={12} className="text-blue-500" />
                        <p className="text-[12px] font-semibold text-[var(--fg)]">{aiResult.title}</p>
                      </div>
                      <p className="text-[11px] text-[var(--fg-muted)] mb-2.5 px-1 leading-relaxed">{aiResult.description}</p>

                      <div className="space-y-0.5 max-h-[280px] overflow-y-auto hide-scrollbar" role="listbox">
                        {aiResult.ingredients.map(({ ingredient, score, detail }, idx) => {
                          const fg = getFoodGroup(ingredient.category);
                          const color = groupColor(fg.groupId);
                          const isActive = activeIndex === idx;
                          return (
                            <button
                              key={ingredient.id}
                              onClick={() => handleSelect(ingredient)}
                              role="option"
                              aria-selected={isActive}
                              className={`w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center gap-3 ${isActive ? 'bg-[var(--hover-bg)]' : 'hover:bg-[var(--hover-bg)]'}`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: color }}
                              />
                              <span className="flex-1 min-w-0">
                                <span className="text-[13px] text-[var(--fg)] font-medium">{ingredient.name}</span>
                                {detail && (
                                  <span className="text-[11px] text-[var(--fg-dim)] ml-2">{detail}</span>
                                )}
                              </span>
                              {score !== undefined && (
                                <span className="text-[11px] font-mono text-[var(--fg-dim)] tabular-nums shrink-0">
                                  {score}%
                                </span>
                              )}
                              <div className="relative group/lab shrink-0">
                                <button
                                  onClick={(e) => { e.stopPropagation(); addToComparison(ingredient.id); }}
                                  className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors ${
                                    comparisonSet.has(ingredient.id)
                                      ? 'bg-emerald-100 text-emerald-600'
                                      : 'text-[var(--fg-dim)] hover:bg-[var(--hover-bg)] hover:text-[var(--fg)]'
                                  }`}
                                >
                                  <FlaskConical size={12} />
                                </button>
                                <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-md bg-[var(--fg)] text-white text-[11px] font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover/lab:opacity-100 transition-opacity z-50 shadow-lg">
                                  {comparisonSet.has(ingredient.id) ? 'In Flavor Lab' : 'Add to Flavor Lab'}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Regular ingredient search results */}
              {!aiResult && searchResults.length > 0 && (
                <div className="p-3">
                  {/* Top match as select card */}
                  <div className="mb-2">
                    <IngredientSelectCard
                      ingredient={searchResults[0]}
                      onSelect={() => handleSelect(searchResults[0])}
                    />
                  </div>

                  {/* Remaining results */}
                  {searchResults.length > 1 && (
                    <div className="space-y-0.5" role="listbox">
                      {searchResults.slice(1).map((ingr, idx) => {
                        const fg = getFoodGroup(ingr.category);
                        const color = groupColor(fg.groupId);
                        const isActive = activeIndex === idx + 1; // +1 because first item is the select card
                        return (
                          <button
                            key={ingr.id}
                            onClick={() => handleSelect(ingr)}
                            role="option"
                            aria-selected={isActive}
                            className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-3 transition-colors ${isActive ? 'bg-[var(--hover-bg)]' : 'hover:bg-[var(--hover-bg)]'}`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <span className={`flex-1 text-[13px] ${selectedIngredients.has(ingr.id) ? 'text-[var(--fg)] font-medium' : 'text-[var(--fg-muted)]'}`}>
                              {ingr.name}
                            </span>
                            <span className="text-[var(--fg-dim)] text-[11px]">{fg.groupName}</span>
                            <div className="relative group/lab shrink-0">
                              <button
                                onClick={(e) => { e.stopPropagation(); addToComparison(ingr.id); }}
                                className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors ${
                                  comparisonSet.has(ingr.id)
                                    ? 'bg-emerald-100 text-emerald-600'
                                    : 'text-[var(--fg-dim)] hover:bg-[var(--hover-bg)] hover:text-[var(--fg)]'
                                }`}
                              >
                                <FlaskConical size={12} />
                              </button>
                              <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-md bg-[var(--fg)] text-white text-[11px] font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover/lab:opacity-100 transition-opacity z-50 shadow-lg">
                                {comparisonSet.has(ingr.id) ? 'In Flavor Lab' : 'Add to Flavor Lab'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

        </div>
    </div>
  );
}
