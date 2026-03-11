import type { Ingredient, Compound, Pairing } from '../types/flavor';

export interface FlavorData {
  ingredients: Ingredient[];
  compounds: Compound[];
  pairings: Pairing[];
  compoundMap: Map<string, Compound>;
}

let cached: FlavorData | null = null;

export async function loadFlavorData(): Promise<FlavorData> {
  if (cached) return cached;

  const [ingredients, compounds, pairings] = await Promise.all([
    fetch('/data/ingredients.json').then((r) => r.json()) as Promise<Ingredient[]>,
    fetch('/data/compounds.json').then((r) => r.json()) as Promise<Compound[]>,
    fetch('/data/pairings.json').then((r) => r.json()) as Promise<Pairing[]>,
  ]);

  const compoundMap = new Map<string, Compound>(
    compounds.map((c) => [c.id, c])
  );

  cached = {
    ingredients,
    compounds,
    pairings,
    compoundMap,
  };
  return cached;
}
