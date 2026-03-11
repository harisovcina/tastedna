import type { Compound } from '../types/flavor';

/**
 * Aromatic flavor profile keywords — these represent aroma-detectable
 * volatile compounds (perceived via olfaction).
 *
 * Aroma drives ~80% of flavor perception (Foodpairing methodology).
 */
export const AROMATIC_PROFILES = new Set<string>([
  'floral',
  'fruity',
  'citrus',
  'woody',
  'smoky',
  'herbal',
  'nutty',
  'roasted',
  'green',
  'fresh',
  'waxy',
  'tropical',
  'rose',
  'balsam',
  'minty',
  'earthy',
  'sulfurous',
  'creamy',
  'fatty',
]);

// Taste-only profiles (NOT aromatic — perceived on the tongue, not by smell):
// sweet, sour, bitter, salty, umami, spicy

/**
 * Returns true if any of the compound's flavor profiles are aromatic
 * (i.e. detectable by smell rather than taste alone).
 */
export function isAromaticCompound(compound: { flavorProfile: string[] }): boolean {
  return compound.flavorProfile.some((fp) => AROMATIC_PROFILES.has(fp.toLowerCase()));
}

/**
 * Computes Jaccard similarity using ONLY aromatic compounds.
 *
 * Filters both compound ID sets to aromatic-only, then returns
 * |intersection| / |union|.  Returns 0 when the union is empty.
 */
export function getAromaticOverlap(
  compoundIdsA: string[],
  compoundIdsB: string[],
  compoundMap: Map<string, Compound>,
): number {
  const aromaticA = new Set(
    compoundIdsA.filter((id) => {
      const c = compoundMap.get(id);
      return c ? isAromaticCompound(c) : false;
    }),
  );

  const aromaticB = new Set(
    compoundIdsB.filter((id) => {
      const c = compoundMap.get(id);
      return c ? isAromaticCompound(c) : false;
    }),
  );

  let intersection = 0;
  for (const id of aromaticA) {
    if (aromaticB.has(id)) intersection++;
  }

  const union = aromaticA.size + aromaticB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}
