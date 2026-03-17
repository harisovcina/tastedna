import { useMemo } from 'react';
import { useFlavorStore } from '../store/flavorStore';
import type { Compound } from '../types/flavor';
import type { IngredientDetails, PairingDetail, PairingTag } from './useIngredientDetails';
import { getFoodGroup } from '../utils/foodGroups';
import { getIngredientImageUrl } from '../utils/ingredientImage';

export function useIngredientDetailsById(id: string | null): IngredientDetails | null {
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const compoundMap = useFlavorStore((s) => s.compoundMap);
  const pairingIndex = useFlavorStore((s) => s.pairingIndex);

  return useMemo(() => {
    if (!id) return null;

    const ingredient = ingredientMap.get(id);
    if (!ingredient) return null;

    const imageUrl = getIngredientImageUrl(ingredient.name);

    // Resolve compounds
    const compounds: Compound[] = [];
    for (const cid of ingredient.compoundIds) {
      const c = compoundMap.get(cid);
      if (c) compounds.push(c);
    }

    // Build pairing details
    const relatedPairings = pairingIndex.get(id) || [];
    const complementary: PairingDetail[] = [];
    const contrasting: PairingDetail[] = [];

    for (const p of relatedPairings) {
      const otherId = p.ingredientA === id ? p.ingredientB : p.ingredientA;
      const other = ingredientMap.get(otherId);
      if (!other) continue;

      const shared: Compound[] = [];
      for (const cid of p.sharedCompounds) {
        const c = compoundMap.get(cid);
        if (c) shared.push(c);
      }

      // Top cuisine by frequency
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

    // Sort by overlap score descending
    complementary.sort((a, b) => b.pairing.overlapScore - a.pairing.overlapScore);
    contrasting.sort((a, b) => b.pairing.overlapScore - a.pairing.overlapScore);

    // Tag top 3 contrasting pairings as "surprising"
    let surprisingCount = 0;
    for (const d of contrasting) {
      if (surprisingCount >= 3) break;
      if (d.pairing.overlapScore >= 0.6 && !d.tags.includes('classic')) {
        d.tags.push('surprising');
        surprisingCount++;
      }
    }

    return {
      ingredient,
      imageUrl,
      compounds,
      complementary,
      contrasting,
    };
  }, [id, ingredientMap, compoundMap, pairingIndex]);
}
