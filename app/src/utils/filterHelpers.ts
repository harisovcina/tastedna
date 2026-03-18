import type { Ingredient, Pairing, PairingIndexEntry, ActiveFilters, DietaryFlags } from '../types/flavor';
import { getFoodGroup } from './foodGroups';

const TASTE_THRESHOLD = 0.03;

// Map user-facing taste names to compound-level flavor profiles
const TASTE_ALIASES: Record<string, string[]> = {
  umami: ['meaty', 'savory', 'cheese', 'cheesy', 'mushroom', 'beefy', 'meat', 'bouillon', 'brothy'],
};

function tasteMatches(
  taste: string,
  scores: Map<string, number>,
): boolean {
  const aliases = TASTE_ALIASES[taste];
  if (aliases) {
    return aliases.some((a) => (scores.get(a) ?? 0) >= TASTE_THRESHOLD);
  }
  return (scores.get(taste) ?? 0) >= TASTE_THRESHOLD;
}

export function ingredientMatchesFilters(
  ing: Ingredient,
  filters: ActiveFilters,
  tasteScores: Map<string, Map<string, number>>,
): boolean {
  // Taste profile filter (AND — must have ALL selected tastes)
  if (filters.tasteProfile.length > 0) {
    const scores = tasteScores.get(ing.id);
    if (!scores) return false;
    const match = filters.tasteProfile.every((t) => tasteMatches(t, scores));
    if (!match) return false;
  }

  // Cuisine filter (OR within group)
  if (filters.cuisine.length > 0) {
    const match = filters.cuisine.some((c) => ing.cuisines.includes(c));
    if (!match) return false;
  }

  // Category filter (OR within group)
  if (filters.category.length > 0) {
    const group = getFoodGroup(ing.category);
    const match = filters.category.includes(group.groupName);
    if (!match) return false;
  }

  // Dietary filter — use precomputed dietary flags from enriched data
  if (filters.dietary.length > 0 && ing.dietary) {
    const flagMap: Record<string, keyof DietaryFlags> = {
      vegan: 'vegan',
      vegetarian: 'vegetarian',
      'dairy-free': 'dairyFree',
      'gluten-free': 'glutenFree',
      'nut-free': 'nutFree',
      'alcohol-free': 'alcoholFree',
      halal: 'halal',
      kosher: 'kosher',
    };
    for (const prefId of filters.dietary) {
      const flagKey = flagMap[prefId];
      if (flagKey && !ing.dietary[flagKey]) return false;
    }
  }

  return true;
}

/** Works with both full Pairing and lightweight PairingIndexEntry */
export function pairingMatchesMode(
  p: Pairing | PairingIndexEntry,
  filters: ActiveFilters,
): boolean {
  const { connectionMode, harmonyThreshold, contrastThreshold } = filters;
  const score = 's' in p ? p.s : p.overlapScore;
  if (connectionMode === 'all') return true;
  if (connectionMode === 'harmony') return score >= harmonyThreshold;
  if (connectionMode === 'contrast') return score < contrastThreshold;
  if (connectionMode === 'aroma') return true;
  // bridge
  return score >= contrastThreshold && score < harmonyThreshold;
}

export function getTasteIntensity(
  ingId: string,
  taste: string,
  tasteScores: Map<string, Map<string, number>>,
): number {
  return tasteScores.get(ingId)?.get(taste) ?? 0;
}
