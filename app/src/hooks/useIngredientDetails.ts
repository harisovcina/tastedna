import { useMemo } from 'react';
import { useFlavorStore } from '../store/flavorStore';
import type { Ingredient, Compound, Pairing } from '../types/flavor';
import { getFoodGroup } from '../utils/foodGroups';
import { getIngredientImageUrl } from '../utils/ingredientImage';

export type PairingTag = 'classic' | 'surprising' | 'substitute';

export interface PairingDetail {
  ingredient: Ingredient;
  pairing: Pairing;
  sharedCompounds: Compound[];
  topCuisine: string | null;
  tags: PairingTag[];
}

export interface IngredientDetails {
  ingredient: Ingredient;
  imageUrl: string;
  compounds: Compound[];
  complementary: PairingDetail[];
  contrasting: PairingDetail[];
}

export function useIngredientDetails(): IngredientDetails | null {
  const selectedIngredients = useFlavorStore((s) => s.selectedIngredients);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const compoundMap = useFlavorStore((s) => s.compoundMap);
  const pairingIndex = useFlavorStore((s) => s.pairingIndex);
  const allIngredients = useFlavorStore((s) => s.ingredients);

  // Use the first selected ingredient for the detail panel
  const selectedId = useMemo(() => {
    const iter = selectedIngredients.values().next();
    return iter.done ? null : iter.value;
  }, [selectedIngredients]);

  return useMemo(() => {
    if (!selectedId) return null;

    const ingredient = ingredientMap.get(selectedId);
    if (!ingredient) return null;

    const imageUrl = getIngredientImageUrl(ingredient.name);

    // Compound frequency: how many ingredients contain each compound (lower = more unique)
    const compoundFreq = new Map<string, number>();
    for (const ing of allIngredients) {
      for (const cid of ing.compoundIds) {
        compoundFreq.set(cid, (compoundFreq.get(cid) || 0) + 1);
      }
    }

    // Resolve compounds and sort: most flavor notes first, then by uniqueness (rarest first)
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

    // Build pairing details
    const relatedPairings = pairingIndex.get(selectedId) || [];
    const complementary: PairingDetail[] = [];
    const contrasting: PairingDetail[] = [];

    for (const p of relatedPairings) {
      const otherId = p.ingredientA === selectedId ? p.ingredientB : p.ingredientA;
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

    // Tag top 3 contrasting pairings as "surprising" (strongest cross-group matches)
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
  }, [selectedId, ingredientMap, compoundMap, pairingIndex, allIngredients]);
}
