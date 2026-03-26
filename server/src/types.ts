export interface Ingredient {
  id: string;
  name: string;
  aliases: string[];
  scientificName: string | null;
  description: string;
  entityId: number | null;
  category: string;
  foodGroup: string;
  compoundIds: string[];
  flavorProfile: string[];
  dietary: {
    vegan: boolean;
    vegetarian: boolean;
    glutenFree: boolean;
    dairyFree: boolean;
    nutFree: boolean;
    eggFree: boolean;
    alcoholFree: boolean;
    halal: boolean;
    kosher: boolean;
  };
  allergens: string[];
  nutrition: { calories: number; protein: number; fat: number; carbs: number; fiber: number } | null;
  cuisines: string[];
  season: string[] | null;
  pairingCount: number;
  topPairings: string[];
  substitutes: string[];
  chordPosition: number;
  clusterId: number;
  clusterLabel: string;
  recipePopularity: { count: number; score: number; rank: number } | null;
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
  traditionalScore?: number;
  recipeCooccurrence?: number;
  recipeCount?: number;
  source?: 'compound' | 'recipe';
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  sessionId: string;
  isPro: boolean;
}
