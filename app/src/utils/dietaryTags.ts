// Dietary tags derived from ingredient category + name.
// Tags represent what an ingredient CONTAINS (allergen/property).

const DAIRY_CATEGORIES = new Set(['dairy']);
const MEAT_CATEGORIES = new Set(['meat']);
const FISH_CATEGORIES = new Set(['fish']);
const SHELLFISH_CATEGORIES = new Set(['seafood']);
const NUT_CATEGORIES = new Set(['nut']);
const ALCOHOL_CATEGORIES = new Set(['beverage alcoholic']);
const GLUTEN_CATEGORIES = new Set(['bakery', 'cereal']);

// Cereal items that are naturally gluten-free
const GLUTEN_FREE_NAMES = /\b(rice|corn|maize|oat|millet|sorghum|quinoa|buckwheat|amaranth|teff|popcorn|sweetcorn)\b/i;

export type DietaryTag = 'dairy' | 'meat' | 'fish' | 'shellfish' | 'gluten' | 'nut' | 'alcohol';

export function getDietaryTags(category: string, name: string): DietaryTag[] {
  const tags: DietaryTag[] = [];
  const cat = category.toLowerCase();

  if (DAIRY_CATEGORIES.has(cat)) tags.push('dairy');
  if (MEAT_CATEGORIES.has(cat)) tags.push('meat');
  if (FISH_CATEGORIES.has(cat)) tags.push('fish');
  if (SHELLFISH_CATEGORIES.has(cat)) tags.push('shellfish');
  if (NUT_CATEGORIES.has(cat)) tags.push('nut');
  if (ALCOHOL_CATEGORIES.has(cat)) tags.push('alcohol');
  if (GLUTEN_CATEGORIES.has(cat) && !GLUTEN_FREE_NAMES.test(name)) tags.push('gluten');

  return tags;
}

// Dietary preferences users can toggle — each excludes ingredients with certain tags
export interface DietaryPreference {
  id: string;
  label: string;
  excludes: DietaryTag[];
}

export const DIETARY_PREFERENCES: DietaryPreference[] = [
  { id: 'vegan', label: 'Vegan', excludes: ['dairy', 'meat', 'fish', 'shellfish'] },
  { id: 'vegetarian', label: 'Vegetarian', excludes: ['meat', 'fish', 'shellfish'] },
  { id: 'dairy-free', label: 'Dairy-free', excludes: ['dairy'] },
  { id: 'gluten-free', label: 'Gluten-free', excludes: ['gluten'] },
  { id: 'nut-free', label: 'Nut-free', excludes: ['nut'] },
  { id: 'alcohol-free', label: 'Alcohol-free', excludes: ['alcohol'] },
];
