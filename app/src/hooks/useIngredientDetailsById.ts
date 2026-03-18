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

    const classic: PairingDetail[] = [];
    const discover: PairingDetail[] = [];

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

        const culinaryScore = (tScore * 0.5) + (cuisineFreqNorm * 0.3) + (p.overlapScore * 0.2);

        const tags: PairingTag[] = [];
        const isClassicCandidate = tScore >= 0.5 || cuisineFreq >= cuisineQ75;

        if (tScore >= 0.7) tags.push('classic');
        if (tScore < 0.5 && cuisineFreq >= cuisineQ75) tags.push('popular');
        if (sameCategory && p.overlapScore >= 0.8) tags.push('substitute');

        const mode: PairingMode = p.overlapScore >= medianOverlap ? 'harmony' : 'contrast';

        const detail: PairingDetail = {
          ingredient: other,
          pairing: { ...p, traditionalScore: tScore } as Pairing,
          sharedCompounds: shared,
          tags,
          mode,
        };

        (detail as any)._culinaryScore = culinaryScore;

        if (isClassicCandidate) {
          classic.push(detail);
        } else {
          discover.push(detail);
        }
      }

      classic.sort((a, b) => ((b as any)._culinaryScore ?? 0) - ((a as any)._culinaryScore ?? 0));
      discover.sort((a, b) => b.pairing.overlapScore - a.pairing.overlapScore);

      let surprisingCount = 0;
      for (const d of discover) {
        if (surprisingCount >= 3) break;
        if (d.pairing.overlapScore >= 0.5 && !d.tags.includes('substitute')) {
          d.tags.push('surprising');
          surprisingCount++;
        }
      }
    }

    return {
      ingredient,
      imageUrl,
      compounds,
      classic,
      discover,
    };
  }, [id, ingredientMap, compoundMap, pairings]);

  return { details, isLoadingPairings };
}
