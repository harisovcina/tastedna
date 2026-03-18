/**
 * Curated list of well-known classic ingredient pairings with traditional scores.
 * Scores range from 0.5 (notable) to 1.0 (iconic).
 *
 * Sources: culinary tradition, chef consensus, food science literature.
 * Names must match the ingredient database exactly (lowercase matching).
 */

type PairingEntry = [string, string, number];

const CLASSIC_PAIRINGS: PairingEntry[] = [
  // ═══════════════════════════════════════════
  // ICONIC (0.95 – 1.0)
  // ═══════════════════════════════════════════
  ['tomato', 'basil', 1.0],
  ['tomato', 'mozzarella cheese', 1.0],
  ['strawberry', 'cream', 0.95],
  ['chocolate', 'coffee', 0.95],
  ['apple', 'cinnamon', 0.95],
  ['garlic', 'butter', 0.95],
  ['lemon', 'fish', 0.95],
  ['lime', 'coriander', 0.95],
  ['peanut', 'chocolate', 0.95],

  // ═══════════════════════════════════════════
  // VERY WELL-KNOWN (0.85 – 0.94)
  // ═══════════════════════════════════════════
  // Meat + herb/spice
  ['lamb', 'rosemary', 0.9],
  ['lamb', 'mint', 0.9],
  ['chicken', 'thyme', 0.9],
  ['chicken', 'lemon', 0.9],
  ['chicken', 'garlic', 0.85],
  ['pork', 'apple', 0.9],
  ['pork', 'sage', 0.85],
  ['beef', 'mushroom', 0.9],
  ['beef', 'onion', 0.85],
  ['beef', 'pepper', 0.85],
  ['ham', 'cheese', 0.85],
  ['ham', 'mustard', 0.85],

  // Seafood
  ['salmon', 'dill', 0.9],
  ['salmon', 'lemon', 0.85],
  ['shrimp', 'garlic', 0.85],
  ['shrimp', 'lime', 0.85],
  ['lobster', 'butter', 0.9],
  ['oyster', 'lemon', 0.85],
  ['crab', 'butter', 0.85],
  ['anchovy', 'garlic', 0.85],
  ['scallop', 'butter', 0.85],
  ['tuna', 'sesame', 0.85],

  // Cheese pairings
  ['cheese', 'grape', 0.9],
  ['pear', 'blue cheese', 0.9],
  ['fig', 'goat cheese', 0.85],
  ['honey', 'cheese', 0.85],
  ['walnut', 'blue cheese', 0.85],
  ['apple', 'cheddar cheese', 0.85],

  // Fruit + fruit / fruit + cream
  ['chocolate', 'raspberry', 0.9],
  ['chocolate', 'vanilla', 0.9],
  ['chocolate', 'banana', 0.85],
  ['chocolate', 'cherry', 0.85],
  ['chocolate', 'hazelnut', 0.9],
  ['chocolate', 'mint', 0.85],
  ['chocolate', 'orange', 0.85],
  ['chocolate', 'coconut', 0.85],
  ['strawberry', 'chocolate', 0.85],
  ['lemon', 'blueberry', 0.85],
  ['peach', 'cream', 0.85],
  ['banana', 'honey', 0.85],

  // Herb + staple
  ['garlic', 'onion', 0.9],
  ['garlic', 'olive', 0.85],
  ['garlic', 'parsley', 0.85],
  ['basil', 'olive', 0.85],
  ['rosemary', 'potato', 0.85],
  ['thyme', 'mushroom', 0.85],

  // ═══════════════════════════════════════════
  // WELL-KNOWN (0.75 – 0.84)
  // ═══════════════════════════════════════════
  // Spice + ingredient
  ['cinnamon', 'nutmeg', 0.8],
  ['cinnamon', 'honey', 0.8],
  ['cinnamon', 'vanilla', 0.8],
  ['ginger', 'lemon', 0.8],
  ['ginger', 'honey', 0.8],
  ['ginger', 'garlic', 0.8],
  ['cumin', 'coriander', 0.8],
  ['cumin', 'chili', 0.8],
  ['turmeric', 'pepper', 0.75],
  ['turmeric', 'ginger', 0.75],
  ['cardamom', 'coffee', 0.8],
  ['cardamom', 'cinnamon', 0.75],
  ['star anise', 'cinnamon', 0.75],
  ['clove', 'cinnamon', 0.8],
  ['clove', 'orange', 0.75],
  ['saffron', 'rice', 0.8],
  ['vanilla', 'cream', 0.8],
  ['vanilla', 'sugar', 0.8],

  // Vegetable pairings
  ['tomato', 'onion', 0.8],
  ['tomato', 'garlic', 0.8],
  ['tomato', 'olive', 0.8],
  ['tomato', 'oregano', 0.8],
  ['tomato', 'pepper', 0.75],
  ['potato', 'butter', 0.8],
  ['potato', 'cream', 0.75],
  ['potato', 'onion', 0.75],
  ['corn', 'butter', 0.8],
  ['carrot', 'ginger', 0.8],
  ['carrot', 'honey', 0.75],
  ['celery', 'onion', 0.75],
  ['celery', 'carrot', 0.75],
  ['avocado', 'lime', 0.8],
  ['avocado', 'tomato', 0.75],
  ['cucumber', 'dill', 0.8],
  ['cucumber', 'mint', 0.75],
  ['beetroot', 'goat cheese', 0.8],
  ['fennel', 'orange', 0.75],
  ['fennel', 'lemon', 0.75],
  ['mushroom', 'garlic', 0.8],
  ['mushroom', 'thyme', 0.8],
  ['mushroom', 'onion', 0.75],
  ['mushroom', 'truffle', 0.8],
  ['leek', 'potato', 0.75],
  ['leek', 'cream', 0.75],

  // Citrus
  ['lemon', 'honey', 0.8],
  ['lemon', 'garlic', 0.75],
  ['lemon', 'olive', 0.75],
  ['lime', 'chili', 0.8],
  ['lime', 'coconut', 0.8],
  ['lime', 'mango', 0.75],
  ['orange', 'chocolate', 0.8],
  ['orange', 'almond', 0.75],
  ['orange', 'cranberry', 0.8],
  ['grapefruit', 'honey', 0.75],

  // Nuts
  ['almond', 'cherry', 0.8],
  ['almond', 'honey', 0.8],
  ['walnut', 'honey', 0.8],
  ['walnut', 'apple', 0.75],
  ['pistachio', 'rose', 0.8],
  ['pistachio', 'lemon', 0.75],
  ['hazelnut', 'coffee', 0.8],
  ['peanut', 'chili', 0.75],
  ['peanut', 'lime', 0.75],
  ['coconut', 'chocolate', 0.75],
  ['coconut', 'pineapple', 0.75],
  ['coconut', 'mango', 0.75],
  ['sesame', 'ginger', 0.75],
  ['sesame', 'honey', 0.75],

  // Dairy
  ['cream', 'vanilla', 0.8],
  ['cream', 'chocolate', 0.8],
  ['cream', 'coffee', 0.8],
  ['butter', 'sage', 0.8],
  ['butter', 'lemon', 0.75],
  ['yogurt', 'cucumber', 0.8],
  ['yogurt', 'honey', 0.8],
  ['yogurt', 'mint', 0.75],
  ['milk', 'honey', 0.75],
  ['milk', 'vanilla', 0.75],
  ['milk', 'chocolate', 0.75],

  // Grains + staples
  ['rice', 'ginger', 0.75],
  ['rice', 'garlic', 0.75],

  // ═══════════════════════════════════════════
  // NOTABLE (0.6 – 0.74)
  // ═══════════════════════════════════════════
  // Adventurous classics
  ['mango', 'chili', 0.7],
  ['mango', 'lime', 0.7],
  ['pineapple', 'chili', 0.65],
  ['pineapple', 'ginger', 0.65],
  ['pomegranate', 'walnut', 0.65],
  ['pomegranate', 'mint', 0.65],
  ['fig', 'honey', 0.7],
  ['fig', 'walnut', 0.7],
  ['fig', 'almond', 0.65],
  ['cherry', 'vanilla', 0.65],
  ['cherry', 'almond', 0.7],
  ['plum', 'cinnamon', 0.65],
  ['plum', 'ginger', 0.65],
  ['grape', 'walnut', 0.65],
  ['blackberry', 'apple', 0.65],
  ['blackberry', 'lemon', 0.65],
  ['cranberry', 'orange', 0.7],
  ['banana', 'cinnamon', 0.65],
  ['banana', 'coconut', 0.65],
  ['banana', 'walnut', 0.65],
  ['peach', 'ginger', 0.65],
  ['peach', 'vanilla', 0.65],
  ['peach', 'basil', 0.6],
  ['melon', 'mint', 0.65],

  // Savory notable
  ['truffle', 'butter', 0.7],
  ['truffle', 'cream', 0.65],
  ['truffle', 'potato', 0.65],
  ['saffron', 'cream', 0.65],
  ['tarragon', 'chicken', 0.7],
  ['tarragon', 'lemon', 0.65],
  ['oregano', 'tomato', 0.7],
  ['oregano', 'olive', 0.65],
  ['parsley', 'lemon', 0.65],
  ['chive', 'cream', 0.65],
  ['chive', 'potato', 0.65],
  ['dill', 'salmon', 0.7],
  ['dill', 'cream', 0.65],
  ['dill', 'lemon', 0.65],
  ['mustard', 'honey', 0.7],
  ['vinegar', 'honey', 0.65],
  ['onion', 'thyme', 0.65],
  ['shallot', 'vinegar', 0.65],
  ['shallot', 'butter', 0.6],

  // Umami / Asian-inspired
  ['ginger', 'garlic', 0.7],
  ['ginger', 'sesame', 0.65],
  ['sesame', 'rice', 0.6],
  ['coconut', 'chili', 0.6],
  ['peanut', 'coriander', 0.6],

  // Brunch / comfort
  ['honey', 'lemon', 0.7],
  ['honey', 'ginger', 0.7],
  ['honey', 'walnut', 0.65],
  ['sugar', 'cinnamon', 0.7],
  ['sugar', 'lemon', 0.65],
  ['coffee', 'cream', 0.7],
  ['coffee', 'vanilla', 0.65],
  ['coffee', 'cinnamon', 0.6],
  ['tea', 'honey', 0.65],
  ['tea', 'lemon', 0.65],
  ['tea', 'ginger', 0.65],
  ['tea', 'mint', 0.65],
  ['cocoa', 'vanilla', 0.7],
  ['cocoa', 'cinnamon', 0.65],
  ['cocoa', 'chili', 0.6],

  // Emerging / modern classics
  ['rose', 'cardamom', 0.65],
  ['rose', 'pistachio', 0.65],
  ['rose', 'lemon', 0.6],
  ['lavender', 'honey', 0.6],
  ['lavender', 'lemon', 0.6],
  ['black pepper', 'strawberry', 0.6],
  ['blue cheese', 'honey', 0.65],
  ['blue cheese', 'walnut', 0.65],
  ['goat cheese', 'honey', 0.65],
  ['goat cheese', 'beetroot', 0.65],
  ['feta cheese', 'melon', 0.6],
  ['olive', 'lemon', 0.6],
  ['olive', 'orange', 0.6],
  ['olive', 'fennel', 0.6],

  // ═══════════════════════════════════════════
  // ADDITIONAL CURATED PAIRINGS
  // ═══════════════════════════════════════════

  // Proteins — poultry & game
  ['duck', 'orange', 0.9],
  ['duck', 'cherry', 0.8],
  ['duck', 'plum', 0.75],
  ['turkey', 'cranberry', 0.9],
  ['turkey', 'sage', 0.85],
  ['turkey', 'thyme', 0.75],
  ['chicken', 'rosemary', 0.8],
  ['chicken', 'mushroom', 0.8],
  ['chicken', 'honey', 0.75],
  ['chicken', 'ginger', 0.75],
  ['chicken', 'curry', 0.75],
  ['venison', 'juniper', 0.85],
  ['venison', 'rosemary', 0.75],
  ['venison', 'blackberry', 0.7],

  // Proteins — pork, beef, lamb extras
  ['bacon', 'egg', 0.9],
  ['bacon', 'maple syrup', 0.85],
  ['beef', 'rosemary', 0.8],
  ['beef', 'garlic', 0.8],
  ['beef', 'thyme', 0.75],
  ['beef', 'horseradish', 0.8],
  ['lamb', 'garlic', 0.8],
  ['lamb', 'cumin', 0.75],
  ['lamb', 'lemon', 0.75],
  ['pork', 'ginger', 0.75],
  ['pork', 'garlic', 0.8],
  ['pork', 'honey', 0.75],
  ['ham', 'pineapple', 0.75],

  // Vegetables
  ['asparagus', 'lemon', 0.8],
  ['asparagus', 'butter', 0.75],
  ['asparagus', 'parmesan cheese', 0.75],
  ['broccoli', 'garlic', 0.8],
  ['broccoli', 'lemon', 0.7],
  ['broccoli', 'cheese', 0.75],
  ['cauliflower', 'cheese', 0.85],
  ['cauliflower', 'cumin', 0.75],
  ['cauliflower', 'turmeric', 0.7],
  ['spinach', 'nutmeg', 0.8],
  ['spinach', 'garlic', 0.8],
  ['spinach', 'lemon', 0.7],
  ['eggplant', 'tomato', 0.85],
  ['eggplant', 'garlic', 0.8],
  ['eggplant', 'basil', 0.75],
  ['zucchini', 'tomato', 0.8],
  ['zucchini', 'garlic', 0.75],
  ['zucchini', 'basil', 0.7],
  ['sweet potato', 'cinnamon', 0.8],
  ['sweet potato', 'butter', 0.75],
  ['sweet potato', 'ginger', 0.7],
  ['cabbage', 'caraway', 0.75],
  ['pea', 'mint', 0.8],
  ['pea', 'butter', 0.7],
  ['bell pepper', 'onion', 0.75],
  ['bell pepper', 'tomato', 0.75],
  ['artichoke', 'lemon', 0.8],
  ['artichoke', 'garlic', 0.75],

  // Asian staples
  ['ginger', 'soy sauce', 0.85],
  ['tofu', 'sesame', 0.8],
  ['tofu', 'ginger', 0.75],
  ['tofu', 'soy sauce', 0.8],
  ['lemongrass', 'coconut', 0.85],
  ['lemongrass', 'ginger', 0.75],
  ['lemongrass', 'chili', 0.75],
  ['sesame', 'soy sauce', 0.8],
  ['wasabi', 'ginger', 0.7],

  // Grains & staples
  ['pasta', 'tomato', 0.9],
  ['pasta', 'garlic', 0.8],
  ['pasta', 'basil', 0.8],
  ['bread', 'butter', 0.9],
  ['bread', 'olive', 0.75],
  ['oat', 'honey', 0.8],
  ['oat', 'banana', 0.75],
  ['oat', 'cinnamon', 0.75],
  ['rice', 'soy sauce', 0.75],
  ['rice', 'sesame', 0.7],

  // Seafood extras
  ['salmon', 'ginger', 0.75],
  ['salmon', 'soy sauce', 0.75],
  ['tuna', 'ginger', 0.7],
  ['tuna', 'soy sauce', 0.75],
  ['shrimp', 'ginger', 0.75],
  ['shrimp', 'chili', 0.75],
  ['cod', 'lemon', 0.8],
  ['cod', 'dill', 0.75],
];

// Build a lookup map keyed by sorted, lowercased ingredient names
const pairingMap = new Map<string, number>();

for (const [a, b, score] of CLASSIC_PAIRINGS) {
  const key = makeKey(a, b);
  pairingMap.set(key, score);
}

function makeKey(a: string, b: string): string {
  const la = a.toLowerCase().trim();
  const lb = b.toLowerCase().trim();
  return la < lb ? `${la}||${lb}` : `${lb}||${la}`;
}

/**
 * Returns the traditional/classic score for a pair of ingredients.
 * Returns 0 if the pair is not in the curated list.
 * Order-independent and case-insensitive.
 */
export function getTraditionalScore(nameA: string, nameB: string): number {
  return pairingMap.get(makeKey(nameA, nameB)) ?? 0;
}

/**
 * Returns true if the ingredient pair is considered a classic/traditional pairing
 * (curated score >= 0.7).
 */
export function isClassicPairing(nameA: string, nameB: string): boolean {
  return getTraditionalScore(nameA, nameB) >= 0.7;
}
