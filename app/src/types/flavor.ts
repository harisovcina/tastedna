export interface DietaryFlags {
  vegan: boolean;
  vegetarian: boolean;
  glutenFree: boolean;
  dairyFree: boolean;
  nutFree: boolean;
  eggFree: boolean;
  alcoholFree: boolean;
  halal: boolean;
  kosher: boolean;
}

export interface Nutrition {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
}

export interface Ingredient {
  // Identity
  id: string;
  name: string;
  aliases: string[];
  scientificName: string | null;
  description: string;
  entityId: number | null;

  // Classification
  category: string;
  foodGroup: string;

  // Flavor science
  compoundIds: string[];
  flavorProfile: string[];

  // Dietary & allergens
  dietary: DietaryFlags;
  allergens: string[];

  // Nutrition (per 100g, null if unknown)
  nutrition: Nutrition | null;

  // Culinary
  cuisines: string[];
  season: string[] | null;

  // Recipe popularity (from RecipeNLG, null if no data)
  recipePopularity: { count: number; score: number; rank: number } | null;

  // Relationships
  pairingCount: number;
  topPairings: string[];
  substitutes: string[];

  // Visualization
  chordPosition: number;
  clusterId: number;
  clusterLabel: string;

  // Provenance — where the compound data came from.
  // Omitted/undefined is treated as 'flavordb' for legacy entries.
  source?: IngredientSource;
  references?: Reference[];
}

export type IngredientSource = 'flavordb' | 'foodb' | 'composed' | 'curated';

export interface Reference {
  title: string;
  authors?: string;
  journal?: string;
  year?: number;
  doi?: string;
  url?: string;
}

export interface Compound {
  id: string;
  name: string;
  flavorProfile: string[];
}

export interface Pairing {
  ingredientA: string;
  ingredientB: string;
  sharedCompounds: string[];
  overlapScore: number;
  cuisineFrequency: Record<string, number>;
  traditionalScore?: number; // 0-1 composite score
  recipeCooccurrence?: number; // 0-1 normalized PMI from RecipeNLG
  recipeCount?: number; // raw co-occurrence count
  source?: 'compound' | 'recipe'; // how this pairing was discovered
}

/** Lightweight pairing entry for chord diagram rendering (no compound arrays) */
export interface PairingIndexEntry {
  a: string;  // ingredientA
  b: string;  // ingredientB
  s: number;  // overlapScore
  n: number;  // sharedCompounds count
  t?: number; // traditionalScore
  r?: number; // recipeCooccurrence (normalized PMI)
  rc?: number; // recipeCount (raw co-occurrence count)
}

export type ConnectionMode = 'harmony' | 'contrast' | 'bridge' | 'aroma' | 'all';

export interface ActiveFilters {
  tasteProfile: string[];
  cuisine: string[];
  category: string[];
  dietary: string[];
  connectionMode: ConnectionMode;
  harmonyThreshold: number;
  contrastThreshold: number;
}
