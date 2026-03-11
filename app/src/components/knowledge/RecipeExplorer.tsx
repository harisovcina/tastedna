import { useState, useMemo, useRef, useCallback } from 'react';
import { Search, Shuffle, X, AlertCircle, ChefHat } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { findByIngredients } from '../../services/spoonacular';
import { RecipeCard } from '../recipes/RecipeCard';
import type { RecipeByIngredient } from '../../services/spoonacular';

const DIET_OPTIONS = ['vegan', 'vegetarian', 'gluten-free', 'dairy-free'] as const;

interface Props {
  /** Pre-fill with this ingredient if provided */
  ingredientName?: string;
}

export function RecipeExplorer({ ingredientName }: Props) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const ingredients = useFlavorStore((s) => s.ingredients);
  const allCuisines = useFlavorStore((s) => s.allCuisines);
  const pairings = useFlavorStore((s) => s.pairings);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);

  // Search / selection state
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>(
    ingredientName ? [ingredientName] : [],
  );
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Filters
  const [cuisineFilter, setCuisineFilter] = useState('');
  const [dietFilters, setDietFilters] = useState<Set<string>>(new Set());

  // Results
  const [recipes, setRecipes] = useState<RecipeByIngredient[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Autocomplete suggestions
  const suggestions = useMemo(() => {
    if (!query.trim()) return [];
    const lower = query.toLowerCase();
    const selectedSet = new Set(selected.map((s) => s.toLowerCase()));
    return ingredients
      .filter(
        (i) =>
          !selectedSet.has(i.name.toLowerCase()) &&
          (i.name.toLowerCase().includes(lower) ||
            i.aliases.some((a) => a.toLowerCase().includes(lower))),
      )
      .slice(0, 8);
  }, [query, ingredients, selected]);

  const addIngredient = useCallback((name: string) => {
    setSelected((prev) => {
      if (prev.some((s) => s.toLowerCase() === name.toLowerCase())) return prev;
      return [...prev, name];
    });
    setQuery('');
    setShowSuggestions(false);
    inputRef.current?.focus();
  }, []);

  const removeIngredient = useCallback((name: string) => {
    setSelected((prev) => prev.filter((s) => s !== name));
  }, []);

  const toggleDiet = useCallback((diet: string) => {
    setDietFilters((prev) => {
      const next = new Set(prev);
      if (next.has(diet)) next.delete(diet);
      else next.add(diet);
      return next;
    });
  }, []);

  // Compute a "flavor harmony" score for a recipe result
  const computeHarmonyScore = useCallback(
    (recipe: RecipeByIngredient): number => {
      const usedNames = recipe.usedIngredients.map((i) =>
        i.name.toLowerCase(),
      );
      const allNames = [
        ...usedNames,
        ...recipe.missedIngredients.map((i) => i.name.toLowerCase()),
      ];

      // Find how many recipe ingredients exist in our compound database
      let knownCount = 0;
      let totalOverlap = 0;
      let overlapPairs = 0;

      const knownIngredients = allNames
        .map((name) => ingredients.find((i) => i.name.toLowerCase() === name))
        .filter(Boolean);

      knownCount = knownIngredients.length;

      // Check compound overlap between pairs of known recipe ingredients
      for (let i = 0; i < knownIngredients.length; i++) {
        for (let j = i + 1; j < knownIngredients.length; j++) {
          const a = knownIngredients[i]!;
          const b = knownIngredients[j]!;
          const setA = new Set(a.compoundIds);
          const setB = new Set(b.compoundIds);
          let shared = 0;
          for (const cid of setA) {
            if (setB.has(cid)) shared++;
          }
          const union = new Set([...a.compoundIds, ...b.compoundIds]).size;
          if (union > 0) {
            totalOverlap += shared / union;
            overlapPairs++;
          }
        }
      }

      const coverageScore = allNames.length > 0 ? knownCount / allNames.length : 0;
      const avgOverlap = overlapPairs > 0 ? totalOverlap / overlapPairs : 0;
      // Weight: 40% coverage in our DB, 60% average compound overlap
      return Math.round((0.4 * coverageScore + 0.6 * avgOverlap) * 100);
    },
    [ingredients],
  );

  // Search handler
  const handleSearch = useCallback(async () => {
    if (selected.length === 0) return;
    setLoading(true);
    setError(null);
    setHasSearched(true);
    try {
      const results = await findByIngredients(selected, 8);
      setRecipes(results);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to fetch recipes');
    } finally {
      setLoading(false);
    }
  }, [selected]);

  // Surprise Me: pick 2 random ingredients from contrasting pairings
  const handleSurpriseMe = useCallback(async () => {
    if (pairings.length === 0) return;

    // Find contrasting pairings (low overlap = contrasting)
    const contrastingPairings = pairings
      .filter((p) => p.overlapScore < 0.15 && p.overlapScore > 0)
      .sort(() => Math.random() - 0.5);

    let nameA = '';
    let nameB = '';

    if (contrastingPairings.length > 0) {
      const pick = contrastingPairings[0];
      const ingA = ingredientMap.get(pick.ingredientA);
      const ingB = ingredientMap.get(pick.ingredientB);
      if (ingA && ingB) {
        nameA = ingA.name;
        nameB = ingB.name;
      }
    }

    // Fallback: pick 2 random ingredients
    if (!nameA || !nameB) {
      const shuffled = [...ingredients].sort(() => Math.random() - 0.5);
      nameA = shuffled[0]?.name || '';
      nameB = shuffled[1]?.name || '';
    }

    if (!nameA || !nameB) return;

    setSelected([nameA, nameB]);
    setLoading(true);
    setError(null);
    setHasSearched(true);
    try {
      const results = await findByIngredients([nameA, nameB], 8);
      setRecipes(results);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to fetch recipes');
    } finally {
      setLoading(false);
    }
  }, [pairings, ingredientMap, ingredients]);

  return (
    <div ref={sectionRef} data-reveal-section className="px-8 py-6">
      <h3 data-section-header className="text-lg font-bold text-[var(--fg)] mb-1">
        Recipe Discovery
      </h3>
      <p data-section-header className="text-sm text-[var(--fg-muted)] mb-6">
        Search recipes by ingredients, filter by cuisine and diet
      </p>

      {/* Search input */}
      <div className="relative mb-3">
        <div className="flex items-center gap-2 px-3 py-2 bg-[var(--bg)] border border-[var(--border-light)] rounded-lg focus-within:border-[var(--border)] transition-colors">
          <Search size={14} className="text-[var(--fg-dim)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => {
              // Delay to allow click on suggestion
              setTimeout(() => setShowSuggestions(false), 200);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && suggestions.length > 0) {
                addIngredient(suggestions[0].name);
              }
            }}
            placeholder="Add an ingredient..."
            className="flex-1 bg-transparent text-sm text-[var(--fg)] placeholder:text-[var(--fg-dim)] outline-none"
          />
        </div>

        {/* Autocomplete dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-[var(--bg-panel)] border border-[var(--border-light)] rounded-lg shadow-lg z-20 max-h-48 overflow-y-auto">
            {suggestions.map((ing) => (
              <button
                key={ing.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => addIngredient(ing.name)}
                className="w-full px-3 py-2 text-left text-sm text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors flex items-center justify-between"
              >
                <span>{ing.name}</span>
                <span className="text-[10px] text-[var(--fg-dim)]">{ing.category}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Selected ingredient pills */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {selected.map((name) => (
            <span
              key={name}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-full bg-[#374151] text-white"
            >
              {name}
              <button
                onClick={() => removeIngredient(name)}
                className="w-3.5 h-3.5 flex items-center justify-center rounded-full hover:bg-white/20 transition-colors"
              >
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Cuisine filter */}
      <div className="mb-3">
        <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--fg-muted)] mb-1.5 block">
          Cuisine
        </label>
        <select
          value={cuisineFilter}
          onChange={(e) => setCuisineFilter(e.target.value)}
          className="w-full px-3 py-1.5 text-[11px] bg-[var(--bg)] border border-[var(--border-light)] rounded-lg text-[var(--fg)] outline-none focus:border-[var(--border)] transition-colors appearance-none cursor-pointer"
        >
          <option value="">All Cuisines</option>
          {allCuisines.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Diet filter pills */}
      <div className="mb-4">
        <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--fg-muted)] mb-1.5 block">
          Diet
        </label>
        <div className="flex flex-wrap gap-1.5">
          {DIET_OPTIONS.map((diet) => (
            <button
              key={diet}
              onClick={() => toggleDiet(diet)}
              className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide rounded-full border transition-colors ${
                dietFilters.has(diet)
                  ? 'bg-[#374151] text-white border-[#374151]'
                  : 'bg-[var(--bg)] text-[var(--fg-muted)] border-[var(--border-light)] hover:border-[var(--border)]'
              }`}
            >
              {diet}
            </button>
          ))}
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-2 mb-6">
        <button
          onClick={handleSearch}
          disabled={selected.length === 0 || loading}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider rounded-lg bg-[#374151] text-white hover:bg-[#1f2937] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Search size={13} />
          Search Recipes
        </button>
        <button
          onClick={handleSurpriseMe}
          disabled={loading}
          className="flex items-center justify-center gap-1.5 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider rounded-lg bg-[var(--bg)] border border-[var(--border-light)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--border)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Shuffle size={13} />
          Surprise Me
        </button>
      </div>

      {/* Results */}
      {loading && (
        <div className="py-12 text-center">
          <div className="inline-block w-5 h-5 border-2 border-[var(--border)] border-t-[var(--fg-muted)] rounded-full animate-spin" />
          <p className="mt-2 text-xs text-[var(--fg-dim)]">Searching recipes...</p>
        </div>
      )}

      {error && (
        <div className="py-8 text-center">
          <AlertCircle size={20} className="mx-auto text-[var(--fg-dim)]" />
          <p className="mt-2 text-xs text-[var(--fg-muted)]">{error}</p>
        </div>
      )}

      {!loading && !error && hasSearched && recipes.length === 0 && (
        <div className="py-8 text-center text-xs text-[var(--fg-dim)] border border-dashed border-[var(--border-light)] rounded-xl">
          No recipes found. Try different ingredients.
        </div>
      )}

      {!loading && !error && recipes.length > 0 && (
        <div className="space-y-2.5">
          {recipes.map((r) => {
            const harmony = computeHarmonyScore(r);
            return (
              <div key={r.id} className="relative">
                {/* Flavor Harmony badge */}
                <div className="absolute top-2 right-2 z-10">
                  <div
                    className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide tabular-nums"
                    style={{
                      fontFamily: "'DM Mono', monospace",
                      backgroundColor:
                        harmony >= 60
                          ? 'rgba(16,185,129,0.12)'
                          : harmony >= 30
                            ? 'rgba(245,158,11,0.12)'
                            : 'rgba(156,163,175,0.12)',
                      color:
                        harmony >= 60
                          ? '#059669'
                          : harmony >= 30
                            ? '#d97706'
                            : '#6b7280',
                    }}
                  >
                    {harmony}% harmony
                  </div>
                </div>
                <RecipeCard recipe={r} />
              </div>
            );
          })}

          {/* Footer */}
          <div className="pt-2 text-center">
            <span className="text-[10px] text-[var(--fg-dim)]">
              Powered by Spoonacular &middot; {recipes.length} results
            </span>
          </div>
        </div>
      )}

      {/* Empty state before first search */}
      {!hasSearched && !loading && (
        <div className="py-10 text-center border border-dashed border-[var(--border-light)] rounded-xl">
          <ChefHat size={28} className="mx-auto text-[var(--fg-dim)] mb-2" />
          <p className="text-sm text-[var(--fg-muted)]">
            Add ingredients and search for recipes
          </p>
          <p className="text-[11px] text-[var(--fg-dim)] mt-1">
            or try &ldquo;Surprise Me&rdquo; for an unexpected pairing
          </p>
        </div>
      )}
    </div>
  );
}
