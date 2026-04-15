import type { Pairing } from '../types/flavor';
import { API_BASE } from '../lib/constants';

const cache = new Map<string, { data: Pairing[]; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function getCached(key: string): Pairing[] | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

/** Fetch full pairings for a single ingredient */
export async function fetchPairingsForIngredient(
  ingredientId: string,
  limit = 100,
): Promise<Pairing[]> {
  const cacheKey = `ing:${ingredientId}:${limit}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const res = await fetch(`${API_BASE}/api/pairings/${ingredientId}?limit=${limit}`);
  if (!res.ok) return [];

  const data: Pairing[] = await res.json();
  cache.set(cacheKey, { data, timestamp: Date.now() });
  return data;
}

/** Fetch pairings between a set of ingredient IDs */
export async function fetchPairingsBetween(ids: string[]): Promise<Pairing[]> {
  if (ids.length < 2) return [];
  const sorted = [...ids].sort();
  const cacheKey = `between:${sorted.join(',')}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const res = await fetch(`${API_BASE}/api/pairings/between?ids=${sorted.join(',')}`);
  if (!res.ok) return [];

  const data: Pairing[] = await res.json();
  cache.set(cacheKey, { data, timestamp: Date.now() });
  return data;
}
