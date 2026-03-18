import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import type { Ingredient, Compound, Pairing } from '../types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface FlavorDatabase {
  ingredients: Ingredient[];
  ingredientMap: Map<string, Ingredient>;
  /** name (lowercase) → Ingredient for fast lookup */
  ingredientByName: Map<string, Ingredient>;
  compounds: Compound[];
  compoundMap: Map<string, Compound>;
  /** compound name (lowercase) → Compound */
  compoundByName: Map<string, Compound>;
  pairings: Pairing[];
  pairingIndex: Map<string, Pairing[]>;
}

let db: FlavorDatabase | null = null;

export function loadDatabase(): FlavorDatabase {
  if (db) return db;

  const dataDir = resolve(__dirname, '../../../app/public/data');

  const ingredients: Ingredient[] = JSON.parse(readFileSync(resolve(dataDir, 'ingredients.json'), 'utf-8'));
  const compounds: Compound[] = JSON.parse(readFileSync(resolve(dataDir, 'compounds.json'), 'utf-8'));

  // Use pairings-frontend.json (curated ~10K) — much lighter than the full 84MB file
  let pairings: Pairing[];
  try {
    pairings = JSON.parse(readFileSync(resolve(dataDir, 'pairings-frontend.json'), 'utf-8'));
  } catch {
    pairings = JSON.parse(readFileSync(resolve(dataDir, 'pairings.json'), 'utf-8'));
  }

  const ingredientMap = new Map<string, Ingredient>();
  const ingredientByName = new Map<string, Ingredient>();
  for (const i of ingredients) {
    ingredientMap.set(i.id, i);
    ingredientByName.set(i.name.toLowerCase(), i);
    for (const alias of i.aliases) {
      ingredientByName.set(alias.toLowerCase(), i);
    }
  }

  const compoundMap = new Map<string, Compound>();
  const compoundByName = new Map<string, Compound>();
  for (const c of compounds) {
    compoundMap.set(c.id, c);
    compoundByName.set(c.name.toLowerCase(), c);
  }

  const pairingIndex = new Map<string, Pairing[]>();
  for (const p of pairings) {
    if (!pairingIndex.has(p.ingredientA)) pairingIndex.set(p.ingredientA, []);
    if (!pairingIndex.has(p.ingredientB)) pairingIndex.set(p.ingredientB, []);
    pairingIndex.get(p.ingredientA)!.push(p);
    pairingIndex.get(p.ingredientB)!.push(p);
  }

  db = { ingredients, ingredientMap, ingredientByName, compounds, compoundMap, compoundByName, pairings, pairingIndex };
  console.log(`[data] Loaded ${ingredients.length} ingredients, ${compounds.length} compounds, ${pairings.length} pairings`);
  return db;
}
