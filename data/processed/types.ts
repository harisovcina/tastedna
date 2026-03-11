/**
 * FlavorGraph Data Types
 * Matches the JSON structure of ingredients.json, compounds.json, pairings.json
 */

export interface Ingredient {
  /** Unique identifier (e.g. "ingr_239") */
  id: string;
  /** Display name (e.g. "lemon") */
  name: string;
  /** Food category from FlavorDB (e.g. "fruit citrus", "herb", "spice") */
  category: string;
  /** PubChem IDs of compounds found in this ingredient */
  compoundIds: string[];
  /** Cuisines that commonly use this ingredient (sorted by frequency) */
  cuisines: string[];
  /** Angular position on the chord diagram (0-360°), based on compound similarity clustering */
  chordPosition: number;
  /** Cluster ID from hierarchical clustering */
  clusterId: number;
  /** Human-readable cluster label (e.g. "sweet, bitter, green (fruit)") */
  clusterLabel: string;
}

export interface Compound {
  /** PubChem ID */
  id: string;
  /** Common chemical name */
  name: string;
  /** Flavor/aroma descriptors (e.g. ["citrusy", "floral", "sweet"]) */
  flavorProfile: string[];
}

export interface Pairing {
  /** ID of first ingredient */
  ingredientA: string;
  /** ID of second ingredient */
  ingredientB: string;
  /** PubChem IDs of compounds shared between the two ingredients */
  sharedCompounds: string[];
  /** Jaccard similarity index (0-1) of compound sets */
  overlapScore: number;
  /** How often these ingredients co-occur in recipes, by cuisine */
  cuisineFrequency: Record<string, number>;
}

/** The complete FlavorGraph dataset */
export interface FlavorGraphData {
  ingredients: Ingredient[];
  compounds: Compound[];
  pairings: Pairing[];
}
