import { useMemo, useEffect, useState } from 'react';
import { useFlavorStore } from '../store/flavorStore';
import type { Compound, Pairing } from '../types/flavor';
import type { IngredientDetails, PairingDetail, PairingTag, PairingMode } from './useIngredientDetails';
import { getFoodGroup } from '../utils/foodGroups';
import { getIngredientImageUrl } from '../utils/ingredientImage';
import { getTraditionalScore } from '../utils/traditionalPairings';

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

export function useIngredientDetailsById(id: string | null): { details: IngredientDetails | null; isLoadingPairings: boolean } {
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const compoundMap = useFlavorStore((s) => s.compoundMap);
  const fetchPairingsFor = useFlavorStore((s) => s.fetchPairingsFor);
  const fetchedPairings = useFlavorStore((s) => s.fetchedPairings);

  const [isLoadingPairings, setIsLoadingPairings] = useState(false);

  useEffect(() => {
    if (!id) return;
    if (fetchedPairings.has(id)) return;
    setIsLoadingPairings(true);
    fetchPairingsFor(id).finally(() => setIsLoadingPairings(false));
  }, [id, fetchedPairings, fetchPairingsFor]);

  const pairings = id ? fetchedPairings.get(id) : undefined;

  const details = useMemo(() => {
    if (!id) return null;

    const ingredient = ingredientMap.get(id);
    if (!ingredient) return null;

    const imageUrl = getIngredientImageUrl(ingredient.name);
    const selfGroup = getFoodGroup(ingredient.category).groupId;

    const compounds: Compound[] = [];
    for (const cid of ingredient.compoundIds) {
      const c = compoundMap.get(cid);
      if (c) compounds.push(c);
    }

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

      // Median overlap for harmony/contrast split
      const crossGroupOverlaps: number[] = [];
      for (const p of pairings) {
        const otherId = p.ingredientA === id ? p.ingredientB : p.ingredientA;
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
        const otherId = p.ingredientA === id ? p.ingredientB : p.ingredientA;
        const other = ingredientMap.get(otherId);
        if (!other) continue;

        const otherGroup = getFoodGroup(other.category).groupId;
        const sameCategory = other.category === ingredient.category;

        // Filter out same food-group pairings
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

        const mode: PairingMode = p.overlapScore >= medianOverlap ? 'harmony' : 'contrast';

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

      allPairings.sort((a, b) => b.culinaryScore - a.culinaryScore);
    }

    return {
      ingredient,
      imageUrl,
      compounds,
      pairings: allPairings,
    };
  }, [id, ingredientMap, compoundMap, pairings]);

  return { details, isLoadingPairings };
}
