/**
 * Category-Pair Baseline Utilities
 *
 * Provides context for compound overlap scores relative to category-pair averages.
 * E.g., "97 shared compounds — exceptionally high for vegetable-fruit pairings"
 */

interface CategoryBaseline {
  categories: [string, string];
  pairingCount: number;
  mean: number;
  median: number;
  stdev: number;
  percentiles: {
    p25: number;
    p75: number;
    p90: number;
  };
}

type CategoryBaselines = Record<string, CategoryBaseline>;

let baselinesCache: CategoryBaselines | null = null;

/**
 * Load category baselines data (lazy loaded, cached)
 */
async function loadBaselines(): Promise<CategoryBaselines> {
  if (baselinesCache) return baselinesCache;

  const response = await fetch('/data/category-baselines.json');
  if (!response.ok) {
    console.error('Failed to load category baselines');
    return {};
  }

  baselinesCache = await response.json();
  return baselinesCache;
}

/**
 * Get baseline data for a category pair
 */
function getBaseline(cat1: string, cat2: string, baselines: CategoryBaselines): CategoryBaseline | null {
  // Try sorted order
  const key1 = `${cat1}:${cat2}`;
  const key2 = `${cat2}:${cat1}`;

  return baselines[key1] || baselines[key2] || null;
}

/**
 * Get a contextual label for an overlap score given two ingredient categories
 *
 * @param overlapScore - Jaccard overlap score (0-1)
 * @param cat1 - First ingredient category
 * @param cat2 - Second ingredient category
 * @param baselines - Preloaded baselines data (optional, will lazy load if not provided)
 * @returns Contextual label like "Above average for fruit-vegetable" or null if no baseline
 */
export async function getOverlapContext(
  overlapScore: number,
  cat1: string,
  cat2: string,
  baselines?: CategoryBaselines
): Promise<string | null> {
  const data = baselines || await loadBaselines();
  const baseline = getBaseline(cat1, cat2, data);

  if (!baseline) return null;

  const { mean, percentiles } = baseline;
  const catPairLabel = cat1 === cat2 ? cat1 : `${cat1}-${cat2}`;

  // Determine context level
  if (overlapScore >= percentiles.p90) {
    return `Exceptionally high for ${catPairLabel}`;
  } else if (overlapScore >= percentiles.p75) {
    return `Above average for ${catPairLabel}`;
  } else if (overlapScore <= percentiles.p25) {
    return `Below average for ${catPairLabel}`;
  } else {
    return `Typical for ${catPairLabel}`;
  }
}

/**
 * Preload baselines for use in multiple calls (recommended)
 */
export async function preloadBaselines(): Promise<CategoryBaselines> {
  return loadBaselines();
}

/**
 * Get baseline stats for a category pair (for debugging/analysis)
 */
export async function getBaselineStats(cat1: string, cat2: string): Promise<CategoryBaseline | null> {
  const baselines = await loadBaselines();
  return getBaseline(cat1, cat2, baselines);
}
