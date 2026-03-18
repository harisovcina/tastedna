import { useMemo, useEffect, useState } from 'react';
import { useFlavorStore } from '../store/flavorStore';
import type { Compound } from '../types/flavor';
import type { IngredientDetails, PairingDetail, PairingTag } from './useIngredientDetails';
import { getFoodGroup } from '../utils/foodGroups';
import { getIngredientImageUrl } from '../utils/ingredientImage';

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

    const compounds: Compound[] = [];
    for (const cid of ingredient.compoundIds) {
      const c = compoundMap.get(cid);
      if (c) compounds.push(c);
    }

    const complementary: PairingDetail[] = [];
    const contrasting: PairingDetail[] = [];

    if (pairings) {
      for (const p of pairings) {
        const otherId = p.ingredientA === id ? p.ingredientB : p.ingredientA;
        const other = ingredientMap.get(otherId);
        if (!other) continue;

        const shared: Compound[] = [];
        for (const cid of p.sharedCompounds) {
          const c = compoundMap.get(cid);
          if (c) shared.push(c);
        }

        let topCuisine: string | null = null;
        let maxFreq = 0;
        for (const [cuisine, freq] of Object.entries(p.cuisineFrequency)) {
          if (freq > maxFreq) {
            maxFreq = freq;
            topCuisine = cuisine;
          }
        }

        const sameGroup = getFoodGroup(other.category).groupId === getFoodGroup(ingredient.category).groupId;
        const sameCategory = other.category === ingredient.category;
        const tScore = p.traditionalScore ?? 0;
        const tags: PairingTag[] = [];

        if (tScore >= 0.7) tags.push('classic');
        if (sameCategory && p.overlapScore >= 0.8) tags.push('substitute');

        const detail: PairingDetail = {
          ingredient: other,
          pairing: p,
          sharedCompounds: shared,
          topCuisine,
          tags,
        };

        if (sameGroup) {
          complementary.push(detail);
        } else {
          contrasting.push(detail);
        }
      }

      complementary.sort((a, b) => b.pairing.overlapScore - a.pairing.overlapScore);
      contrasting.sort((a, b) => b.pairing.overlapScore - a.pairing.overlapScore);

      let surprisingCount = 0;
      for (const d of contrasting) {
        if (surprisingCount >= 3) break;
        if (d.pairing.overlapScore >= 0.6 && !d.tags.includes('classic')) {
          d.tags.push('surprising');
          surprisingCount++;
        }
      }
    }

    return {
      ingredient,
      imageUrl,
      compounds,
      complementary,
      contrasting,
    };
  }, [id, ingredientMap, compoundMap, pairings]);

  return { details, isLoadingPairings };
}
