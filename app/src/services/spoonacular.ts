const API_KEY = import.meta.env.VITE_SPOONACULAR_API_KEY as string;
const BASE = 'https://api.spoonacular.com';

// ── Types ──────────────────────────────────────────────

export interface RecipeIngredient {
  id: number;
  name: string;
  image: string;
  amount: number;
  unit: string;
  original: string;
}

export interface RecipeByIngredient {
  id: number;
  title: string;
  image: string;
  usedIngredientCount: number;
  missedIngredientCount: number;
  usedIngredients: RecipeIngredient[];
  missedIngredients: RecipeIngredient[];
}

export interface RecipeDetails {
  id: number;
  title: string;
  image: string;
  readyInMinutes: number;
  servings: number;
  sourceUrl: string;
  sourceName: string;
  cuisines: string[];
  dishTypes: string[];
  diets: string[];
  summary: string;
  extendedIngredients: {
    id: number;
    name: string;
    amount: number;
    unit: string;
    original: string;
  }[];
}

// ── Cache ──────────────────────────────────────────────

const cache = new Map<string, { data: unknown; ts: number }>();
const CACHE_TTL = 15 * 60 * 1000; // 15 min

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCache(key: string, data: unknown) {
  cache.set(key, { data, ts: Date.now() });
}

// ── API calls ──────────────────────────────────────────

async function apiFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${BASE}${path}`);
  url.searchParams.set('apiKey', API_KEY);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const cacheKey = url.toString();
  const cached = getCached<T>(cacheKey);
  if (cached) return cached;

  const res = await fetch(url.toString());

  if (res.status === 402) {
    throw new Error('Daily API limit reached (50 pts). Try again tomorrow.');
  }
  if (!res.ok) {
    throw new Error(`Spoonacular API error: ${res.status}`);
  }

  const data = await res.json() as T;
  setCache(cacheKey, data);
  return data;
}

/**
 * Find recipes that use the given ingredients.
 * Costs ~1 point + 0.01 per result.
 */
export async function findByIngredients(
  ingredients: string[],
  count = 8,
): Promise<RecipeByIngredient[]> {
  return apiFetch<RecipeByIngredient[]>('/recipes/findByIngredients', {
    ingredients: ingredients.join(','),
    number: String(count),
    ranking: '1', // maximize used ingredients
    ignorePantry: 'true',
  });
}

/**
 * Get full recipe details.
 * Costs 1 point.
 */
export async function getRecipeInfo(id: number): Promise<RecipeDetails> {
  return apiFetch<RecipeDetails>(`/recipes/${id}/information`);
}
