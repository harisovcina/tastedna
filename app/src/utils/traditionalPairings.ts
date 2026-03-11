/**
 * Curated list of well-known classic ingredient pairings with traditional scores.
 * Scores range from 0.5 (notable) to 1.0 (iconic).
 */

type PairingEntry = [string, string, number];

const CLASSIC_PAIRINGS: PairingEntry[] = [
  // Iconic combinations (0.9 - 1.0)
  ['tomato', 'basil', 1.0],
  ['chocolate', 'coffee', 0.95],
  ['strawberry', 'cream', 0.95],
  ['peanut butter', 'chocolate', 0.95],
  ['apple', 'cinnamon', 0.95],
  ['lemon', 'fish', 0.9],
  ['garlic', 'butter', 0.9],
  ['bacon', 'egg', 0.9],
  ['lime', 'cilantro', 0.9],
  ['tomato', 'mozzarella', 0.9],

  // Very well-known (0.8 - 0.89)
  ['lamb', 'rosemary', 0.85],
  ['ginger', 'soy sauce', 0.85],
  ['garlic', 'onion', 0.85],
  ['chocolate', 'vanilla', 0.85],
  ['lemon', 'honey', 0.85],
  ['chicken', 'thyme', 0.85],
  ['pork', 'apple', 0.85],
  ['cheese', 'wine', 0.85],
  ['salmon', 'dill', 0.85],
  ['beef', 'mushroom', 0.8],
  ['chocolate', 'raspberry', 0.8],
  ['mint', 'chocolate', 0.8],
  ['peach', 'ginger', 0.8],
  ['fig', 'honey', 0.8],
  ['ham', 'cheese', 0.8],
  ['olive oil', 'garlic', 0.8],

  // Well-known (0.7 - 0.79)
  ['cinnamon', 'nutmeg', 0.75],
  ['cucumber', 'dill', 0.75],
  ['avocado', 'lime', 0.75],
  ['blueberry', 'lemon', 0.75],
  ['carrot', 'ginger', 0.75],
  ['potato', 'rosemary', 0.75],
  ['walnut', 'honey', 0.75],
  ['pear', 'blue cheese', 0.75],
  ['cranberry', 'orange', 0.7],
  ['coconut', 'lime', 0.7],
  ['sage', 'brown butter', 0.7],
  ['corn', 'butter', 0.7],

  // Notable (0.5 - 0.69)
  ['beet', 'goat cheese', 0.65],
  ['mango', 'chili', 0.65],
  ['fennel', 'orange', 0.6],
  ['cardamom', 'coffee', 0.6],
  ['pistachio', 'rose', 0.55],
  ['watermelon', 'feta', 0.55],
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
