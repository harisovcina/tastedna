// Maps raw ingredient categories → 12 food supergroups for visual grouping
// The chord diagram uses these groups for arc arrangement, colors, and labels,
// while ribbons still represent compound-overlap pairings.

export interface FoodGroup {
  groupId: number;
  groupName: string;
}

const FOOD_GROUPS: { id: number; name: string; categories: string[] }[] = [
  { id: 0, name: 'Fruit', categories: ['fruit', 'berry', 'fruit citrus', 'fruit-berry', 'fruit essence'] },
  { id: 1, name: 'Vegetables', categories: ['vegetable', 'cabbage', 'vegetable tuber', 'vegetable root', 'vegetable fruit', 'vegetable stem', 'gourd'] },
  { id: 2, name: 'Herbs', categories: ['herb'] },
  { id: 3, name: 'Spices', categories: ['spice'] },
  { id: 4, name: 'Aromatics', categories: ['essential oil', 'flower'] },
  { id: 5, name: 'Nuts & Legumes', categories: ['nut', 'legume', 'seed'] },
  { id: 6, name: 'Grains', categories: ['cereal', 'maize', 'bakery'] },
  { id: 7, name: 'Dairy', categories: ['dairy'] },
  { id: 8, name: 'Meat', categories: ['meat'] },
  { id: 9, name: 'Seafood', categories: ['seafood', 'fish'] },
  { id: 10, name: 'Beverages', categories: ['beverage', 'beverage alcoholic', 'beverage caffeinated'] },
  { id: 11, name: 'Plants & Other', categories: ['plant', 'plant derivative', 'fungus', 'additive', 'dish'] },
];

// Build a lookup map: category → FoodGroup
const CATEGORY_MAP = new Map<string, FoodGroup>();
for (const group of FOOD_GROUPS) {
  for (const cat of group.categories) {
    CATEGORY_MAP.set(cat, { groupId: group.id, groupName: group.name });
  }
}

const DEFAULT_GROUP: FoodGroup = { groupId: 11, groupName: 'Plants & Other' };

export function getFoodGroup(category: string): FoodGroup {
  return CATEGORY_MAP.get(category) ?? DEFAULT_GROUP;
}
