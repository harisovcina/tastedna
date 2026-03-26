import { useMemo, useEffect, useState } from 'react';
import { useFlavorStore } from '../store/flavorStore';
import type { Ingredient, Compound, Pairing } from '../types/flavor';
import { getFoodGroup } from '../utils/foodGroups';
import { getIngredientImageUrl } from '../utils/ingredientImage';
import { getTraditionalScore } from '../utils/traditionalPairings';

export type PairingTag = 'classic' | 'popular' | 'surprising' | 'substitute' | 'crowd-favorite';
export type PairingMode = 'harmony' | 'contrast';

export interface PairingDetail {
  ingredient: Ingredient;
  pairing: Pairing;
  sharedCompounds: Compound[];
  tags: PairingTag[];
  /** Whether this pairing is a harmony (high overlap) or contrast (low overlap) */
  mode: PairingMode;
  /** Unified culinary score (0-1) used for default sorting */
  culinaryScore: number;
}

export interface IngredientDetails {
  ingredient: Ingredient;
  imageUrl: string;
  compounds: Compound[];
  pairings: PairingDetail[];
}

/**
 * Compute total cuisine frequency across all entries for a pairing.
 */
function totalCuisineFreq(p: Pairing): number {
  let sum = 0;
  for (const freq of Object.values(p.cuisineFrequency)) {
    sum += freq;
  }
  return sum;
}

export function useIngredientDetails(): { details: IngredientDetails | null; isLoadingPairings: boolean } {
  const selectedIngredients = useFlavorStore((s) => s.selectedIngredients);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const compoundMap = useFlavorStore((s) => s.compoundMap);
  const allIngredients = useFlavorStore((s) => s.ingredients);
  const fetchPairingsFor = useFlavorStore((s) => s.fetchPairingsFor);
  const fetchedPairings = useFlavorStore((s) => s.fetchedPairings);

  const selectedId = useMemo(() => {
    const iter = selectedIngredients.values().next();
    return iter.done ? null : iter.value;
  }, [selectedIngredients]);

  const [isLoadingPairings, setIsLoadingPairings] = useState(false);

  // Trigger fetch when selection changes
  useEffect(() => {
    if (!selectedId) return;
    if (fetchedPairings.has(selectedId)) return;
    setIsLoadingPairings(true);
    fetchPairingsFor(selectedId).finally(() => setIsLoadingPairings(false));
  }, [selectedId, fetchedPairings, fetchPairingsFor]);

  const pairings = selectedId ? fetchedPairings.get(selectedId) : undefined;

  const details = useMemo(() => {
    if (!selectedId) return null;

    const ingredient = ingredientMap.get(selectedId);
    if (!ingredient) return null;

    const imageUrl = getIngredientImageUrl(ingredient.name);
    const selfGroup = getFoodGroup(ingredient.category).groupId;

    // Compound frequency for sorting
    const compoundFreq = new Map<string, number>();
    for (const ing of allIngredients) {
      for (const cid of ing.compoundIds) {
        compoundFreq.set(cid, (compoundFreq.get(cid) || 0) + 1);
      }
    }

    const compounds: Compound[] = [];
    for (const cid of ingredient.compoundIds) {
      const c = compoundMap.get(cid);
      if (c) compounds.push(c);
    }
    compounds.sort((a, b) => {
      const notesDiff = b.flavorProfile.length - a.flavorProfile.length;
      if (notesDiff !== 0) return notesDiff;
      return (compoundFreq.get(a.id) || 0) - (compoundFreq.get(b.id) || 0);
    });

    const allPairings: PairingDetail[] = [];

    if (pairings) {
      // Compute max cuisine frequency for normalization
      let maxCuisineFreq = 0;
      for (const p of pairings) {
        const cf = totalCuisineFreq(p);
        if (cf > maxCuisineFreq) maxCuisineFreq = cf;
      }

      // Compute cuisine frequency quartile threshold
      const cuisineFreqs: number[] = [];
      for (const p of pairings) {
        cuisineFreqs.push(totalCuisineFreq(p));
      }
      cuisineFreqs.sort((a, b) => a - b);
      const q75Index = Math.floor(cuisineFreqs.length * 0.75);
      const cuisineQ75 = cuisineFreqs[q75Index] ?? 0;

      // Collect overlap scores of cross-group pairings to compute median for harmony/contrast split
      const crossGroupOverlaps: number[] = [];
      for (const p of pairings) {
        const otherId = p.ingredientA === selectedId ? p.ingredientB : p.ingredientA;
        const other = ingredientMap.get(otherId);
        if (!other) continue;
        if (getFoodGroup(other.category).groupId === selfGroup) continue;
        crossGroupOverlaps.push(p.overlapScore);
      }
      crossGroupOverlaps.sort((a, b) => a - b);
      const medianOverlap = crossGroupOverlaps.length > 0
        ? crossGroupOverlaps[Math.floor(crossGroupOverlaps.length / 2)]
        : 0.3;

      for (const p of pairings) {
        const otherId = p.ingredientA === selectedId ? p.ingredientB : p.ingredientA;
        const other = ingredientMap.get(otherId);
        if (!other) continue;

        const otherGroup = getFoodGroup(other.category).groupId;
        const sameCategory = other.category === ingredient.category;

        // Filter out same food-group pairings (no meat+meat, herb+herb, etc.)
        if (otherGroup === selfGroup) continue;

        const shared: Compound[] = [];
        for (const cid of p.sharedCompounds) {
          const c = compoundMap.get(cid);
          if (c) shared.push(c);
        }

        // Compute traditional score from curated list
        const tScore = getTraditionalScore(ingredient.name, other.name);
        const cuisineFreq = totalCuisineFreq(p);
        const cuisineFreqNorm = maxCuisineFreq > 0 ? cuisineFreq / maxCuisineFreq : 0;

        // Culinary score: unified 4-signal blend
        const recipeCooc = p.recipeCooccurrence ?? 0;
        const culinaryScore = (p.overlapScore * 0.25) + (recipeCooc * 0.30) + (cuisineFreqNorm * 0.20) + (tScore * 0.25);

        const tags: PairingTag[] = [];
        const recipeSignal = p.recipeCooccurrence ?? 0;
        const hasRecipeEvidence = p.source === 'recipe' || recipeSignal >= 0.1;
        const hasTraditionalEvidence = tScore >= 0.5;
        const hasCuisineEvidence = cuisineFreq >= cuisineQ75;

        // Classic = proven in practice (traditional, cuisine, OR recipe-backed)
        // Discover = science says try this (compound overlap but little real-world evidence)
        const isClassicCandidate = hasTraditionalEvidence || hasCuisineEvidence || hasRecipeEvidence;

        if (tScore >= 0.7) tags.push('classic');
        if (hasRecipeEvidence && !hasTraditionalEvidence) tags.push('crowd-favorite');
        if (!hasRecipeEvidence && hasCuisineEvidence) tags.push('popular');
        if (sameCategory && p.overlapScore >= 0.8) tags.push('substitute');

        // Harmony vs contrast: above median overlap = harmony, below = contrast
        const mode: PairingMode = p.overlapScore >= medianOverlap ? 'harmony' : 'contrast';

        // Tag surprising: high compound overlap but little recipe/traditional evidence
        if (!isClassicCandidate && p.overlapScore >= 0.4) {
          tags.push('surprising');
        }

        const detail: PairingDetail = {
          ingredient: other,
          pairing: { ...p, traditionalScore: tScore } as Pairing,
          sharedCompounds: shared,
          tags,
          mode,
          culinaryScore,
        };

        allPairings.push(detail);
      }

      // Default sort: culinary score descending
      allPairings.sort((a, b) => b.culinaryScore - a.culinaryScore);
    }

    return {
      ingredient,
      imageUrl,
      compounds,
      pairings: allPairings,
    };
  }, [selectedId, ingredientMap, compoundMap, allIngredients, pairings]);

  return { details, isLoadingPairings };
}
