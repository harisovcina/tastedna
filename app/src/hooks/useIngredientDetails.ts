import { useMemo } from 'react';
import { useFlavorStore } from '../store/flavorStore';
import type { Ingredient, Compound, Pairing } from '../types/flavor';
import { getFoodGroup } from '../utils/foodGroups';
import { getIngredientImageUrl } from '../utils/ingredientImage';

export interface PairingDetail {
  ingredient: Ingredient;
  pairing: Pairing;
  sharedCompounds: Compound[];
  topCuisine: string | null;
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

    // Resolve compounds
    const compounds: Compound[] = [];
    for (const cid of ingredient.compoundIds) {
      const c = compoundMap.get(cid);
      if (c) compounds.push(c);
    }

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

      const detail: PairingDetail = {
        ingredient: other,
        pairing: p,
        sharedCompounds: shared,
        topCuisine,
      };

      if (getFoodGroup(other.category).groupId === getFoodGroup(ingredient.category).groupId) {
        complementary.push(detail);
      } else {
        contrasting.push(detail);
      }
    }

    // Sort by overlap score descending
    complementary.sort((a, b) => b.pairing.overlapScore - a.pairing.overlapScore);
    contrasting.sort((a, b) => b.pairing.overlapScore - a.pairing.overlapScore);

    return {
      ingredient,
      imageUrl,
      compounds,
      complementary,
      contrasting,
    };
  }, [selectedId, ingredientMap, compoundMap, pairingIndex]);
}
