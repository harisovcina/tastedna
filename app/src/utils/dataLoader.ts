import type { Ingredient, Compound, PairingIndexEntry } from '../types/flavor';

export interface FlavorData {
  ingredients: Ingredient[];
  compounds: Compound[];
  pairingIndex: PairingIndexEntry[];
  compoundMap: Map<string, Compound>;
}

let cached: FlavorData | null = null;

export async function loadFlavorData(): Promise<FlavorData> {
  if (cached) return cached;

  const [ingredients, compounds, pairingIndex] = await Promise.all([
    fetch('/data/ingredients.json').then((r) => r.json()) as Promise<Ingredient[]>,
    fetch('/data/compounds.json').then((r) => r.json()) as Promise<Compound[]>,
    fetch('/data/pairing-index.json').then((r) => r.json()) as Promise<PairingIndexEntry[]>,
  ]);

  const compoundMap = new Map<string, Compound>(
    compounds.map((c) => [c.id, c])
  );

  cached = {
    ingredients,
    compounds,
    pairingIndex,
    compoundMap,
  };
  return cached;
}
