import { create } from 'zustand';
import type { Ingredient, Compound, Pairing, PairingIndexEntry, ActiveFilters, ConnectionMode } from '../types/flavor';
import { loadFlavorData } from '../utils/dataLoader';
import { slugify } from '../utils/slugify';
import { fetchPairingsForIngredient } from '../services/pairingsApi';

interface FlavorStore {
  ingredients: Ingredient[];
  ingredientMap: Map<string, Ingredient>;
  compounds: Compound[];
  compoundMap: Map<string, Compound>;
  /** Lightweight pairing index for chord diagram */
  pairingIndex: PairingIndexEntry[];
  /** Lightweight lookup: ingredientId → PairingIndexEntry[] */
  pairingLookup: Map<string, PairingIndexEntry[]>;
  slugMap: Map<string, string>;
  idToSlug: Map<string, string>;
  isLoading: boolean;
  selectedIngredients: Set<string>;
  ingredientHistory: string[];
  hoveredIngredient: string | null;
  selectedCompound: string | null;
  chordThreshold: number;
  activeFilters: ActiveFilters;

  // Precomputed taste scores per ingredient: ingredientId -> { taste -> score }
  tasteScores: Map<string, Map<string, number>>;
  // All unique taste profiles in dataset
  allTastes: string[];
  // All unique cuisines
  allCuisines: string[];

  // Comparison dock
  comparisonSet: Set<string>;
  addToComparison: (id: string) => void;
  removeFromComparison: (id: string) => void;
  clearComparison: () => void;
  setComparisonSet: (ids: string[]) => void;

  // Intro animation
  introAnimDone: boolean;
  setIntroAnimDone: () => void;

  // Free tier limits
  freeViewsUsed: number;
  freeViewsLimit: number;
  showPaywall: boolean;
  setShowPaywall: (v: boolean) => void;
  recordView: () => void;

  // Flavor Lab modal state (used to hide floating chat when lab is open)
  flavorLabOpen: boolean;
  setFlavorLabOpen: (v: boolean) => void;

  // Pro toggle (temporary, remove when real auth is in place)
  isPro: boolean;
  togglePro: () => void;

  // On-demand full pairings (fetched from API)
  fetchedPairings: Map<string, Pairing[]>;
  fetchingPairings: Set<string>;
  fetchPairingsFor: (ingredientId: string) => Promise<Pairing[]>;

  loadData: () => Promise<void>;
  selectIngredient: (id: string | null) => void;
  goBackIngredient: () => void;
  toggleIngredientSelection: (id: string) => void;
  clearSelection: () => void;
  setHoveredIngredient: (id: string | null) => void;
  setSelectedCompound: (id: string | null) => void;
  setChordThreshold: (threshold: number) => void;
  setConnectionMode: (mode: ConnectionMode) => void;
  setHarmonyThreshold: (v: number) => void;
  setContrastThreshold: (v: number) => void;
  toggleFilter: (type: 'tasteProfile' | 'cuisine' | 'category' | 'dietary', value: string) => void;
  clearFilters: () => void;
}

const defaultFilters: ActiveFilters = {
  tasteProfile: [],
  cuisine: [],
  category: [],
  dietary: [],
  connectionMode: 'all',
  harmonyThreshold: 0.3,
  contrastThreshold: 0.1,
};

export const useFlavorStore = create<FlavorStore>((set, get) => ({
  ingredients: [],
  ingredientMap: new Map(),
  compounds: [],
  compoundMap: new Map(),
  pairingIndex: [],
  pairingLookup: new Map(),
  slugMap: new Map(),
  idToSlug: new Map(),
  isLoading: true,
  selectedIngredients: new Set<string>(),
  ingredientHistory: [],
  hoveredIngredient: null,
  selectedCompound: null,
  chordThreshold: 0.15,
  activeFilters: { ...defaultFilters },
  tasteScores: new Map(),
  allTastes: [],
  allCuisines: [],

  comparisonSet: new Set<string>(),

  addToComparison: (id) =>
    set((state) => {
      if (state.comparisonSet.has(id)) return state;
      const next = new Set(state.comparisonSet);
      next.add(id);
      return { comparisonSet: next };
    }),

  removeFromComparison: (id) =>
    set((state) => {
      if (!state.comparisonSet.has(id)) return state;
      const next = new Set(state.comparisonSet);
      next.delete(id);
      return { comparisonSet: next };
    }),

  clearComparison: () => set({ comparisonSet: new Set() }),

  setComparisonSet: (ids) => set({ comparisonSet: new Set(ids) }),

  // Intro animation
  introAnimDone: false,
  setIntroAnimDone: () => set({ introAnimDone: true }),

  // Free tier limits
  freeViewsUsed: (() => {
    try {
      const stored = localStorage.getItem('tastedna_views');
      if (!stored) return 0;
      const { count, date } = JSON.parse(stored);
      if (date !== new Date().toDateString()) return 0;
      return count as number;
    } catch { return 0; }
  })(),
  freeViewsLimit: 10,
  showPaywall: false,
  setShowPaywall: (v) => set({ showPaywall: v }),
  recordView: () =>
    set((state) => {
      const next = state.freeViewsUsed + 1;
      try {
        localStorage.setItem('tastedna_views', JSON.stringify({ count: next, date: new Date().toDateString() }));
      } catch {}
      return { freeViewsUsed: next };
    }),

  // Flavor Lab modal
  flavorLabOpen: false,
  setFlavorLabOpen: (v) => set({ flavorLabOpen: v }),

  // Pro toggle (temporary)
  isPro: false,
  togglePro: () =>
    set((state) => {
      const next = !state.isPro;
      if (!next) {
        try { localStorage.removeItem('tastedna_views'); } catch {}
        return { isPro: next, freeViewsUsed: 0, showPaywall: false };
      }
      return { isPro: next, showPaywall: false };
    }),

  // On-demand full pairings
  fetchedPairings: new Map(),
  fetchingPairings: new Set(),

  fetchPairingsFor: async (ingredientId: string) => {
    const state = get();
    // Return cached if available
    const cached = state.fetchedPairings.get(ingredientId);
    if (cached) return cached;

    // Prevent duplicate fetches
    if (state.fetchingPairings.has(ingredientId)) {
      // Wait for existing fetch
      return new Promise<Pairing[]>((resolve) => {
        const unsub = useFlavorStore.subscribe((s) => {
          const data = s.fetchedPairings.get(ingredientId);
          if (data) {
            unsub();
            resolve(data);
          }
        });
      });
    }

    // Mark as fetching
    set((s) => {
      const next = new Set(s.fetchingPairings);
      next.add(ingredientId);
      return { fetchingPairings: next };
    });

    const pairings = await fetchPairingsForIngredient(ingredientId);

    set((s) => {
      const nextFetched = new Map(s.fetchedPairings);
      nextFetched.set(ingredientId, pairings);
      const nextFetching = new Set(s.fetchingPairings);
      nextFetching.delete(ingredientId);
      return { fetchedPairings: nextFetched, fetchingPairings: nextFetching };
    });

    return pairings;
  },

  loadData: async () => {
    set({ isLoading: true });
    const data = await loadFlavorData();

    const ingredientMap = new Map<string, Ingredient>(
      data.ingredients.map((i) => [i.id, i])
    );

    // Build lightweight pairing lookup
    const pairingLookup = new Map<string, PairingIndexEntry[]>();
    for (const p of data.pairingIndex) {
      if (!pairingLookup.has(p.a)) pairingLookup.set(p.a, []);
      if (!pairingLookup.has(p.b)) pairingLookup.set(p.b, []);
      pairingLookup.get(p.a)!.push(p);
      pairingLookup.get(p.b)!.push(p);
    }

    const slugMap = new Map<string, string>();
    const idToSlug = new Map<string, string>();
    for (const i of data.ingredients) {
      let slug = slugify(i.name);
      if (slugMap.has(slug)) {
        let n = 2;
        while (slugMap.has(`${slug}-${n}`)) n++;
        slug = `${slug}-${n}`;
      }
      slugMap.set(slug, i.id);
      idToSlug.set(i.id, slug);
    }

    // Precompute taste scores
    const tasteScores = new Map<string, Map<string, number>>();
    const tasteSet = new Set<string>();
    const cuisineSet = new Set<string>();

    for (const ing of data.ingredients) {
      const scores = new Map<string, number>();
      const total = ing.compoundIds.length || 1;
      const flavorCounts = new Map<string, number>();

      for (const cid of ing.compoundIds) {
        const c = data.compoundMap.get(cid);
        if (!c) continue;
        for (const fp of c.flavorProfile) {
          const lower = fp.toLowerCase();
          flavorCounts.set(lower, (flavorCounts.get(lower) || 0) + 1);
          tasteSet.add(lower);
        }
      }

      for (const [taste, count] of flavorCounts) {
        scores.set(taste, count / total);
      }

      tasteScores.set(ing.id, scores);

      for (const cuisine of ing.cuisines) {
        cuisineSet.add(cuisine);
      }
    }

    const allTastes = [...tasteSet].sort();
    const allCuisines = [...cuisineSet].sort();

    set({
      ingredients: data.ingredients,
      ingredientMap,
      compounds: data.compounds,
      compoundMap: data.compoundMap,
      pairingIndex: data.pairingIndex,
      pairingLookup,
      slugMap,
      idToSlug,
      tasteScores,
      allTastes,
      allCuisines,
      isLoading: false,
    });
  },

  selectIngredient: (id) =>
    set((state) => {
      if (!id) return { selectedIngredients: new Set<string>(), selectedCompound: null };

      // Push current selection to history (if there is one and it's different)
      const currentId = state.selectedIngredients.values().next().value;
      const history = [...state.ingredientHistory];
      if (currentId && currentId !== id) {
        // Keep last 50 entries, avoid consecutive duplicates
        if (history[history.length - 1] !== currentId) {
          history.push(currentId);
          if (history.length > 50) history.shift();
        }
      }

      if (state.isPro) return { selectedIngredients: new Set([id]), selectedCompound: null, ingredientHistory: history };
      if (state.freeViewsUsed >= state.freeViewsLimit) {
        return { showPaywall: true };
      }
      const next = state.freeViewsUsed + 1;
      try {
        localStorage.setItem('tastedna_views', JSON.stringify({ count: next, date: new Date().toDateString() }));
      } catch {}
      return { selectedIngredients: new Set([id]), selectedCompound: null, freeViewsUsed: next, ingredientHistory: history };
    }),

  goBackIngredient: () =>
    set((state) => {
      if (state.ingredientHistory.length === 0) return state;
      const history = [...state.ingredientHistory];
      const prevId = history.pop()!;
      return { selectedIngredients: new Set([prevId]), selectedCompound: null, ingredientHistory: history };
    }),

  toggleIngredientSelection: (id) =>
    set((state) => {
      const next = new Set(state.selectedIngredients);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { selectedIngredients: next };
    }),

  clearSelection: () => set({ selectedIngredients: new Set(), selectedCompound: null }),

  setHoveredIngredient: (id) => set({ hoveredIngredient: id }),

  setSelectedCompound: (id) =>
    set((state) => ({
      selectedCompound: state.selectedCompound === id ? null : id,
    })),

  setChordThreshold: (threshold) => set({ chordThreshold: threshold }),

  setConnectionMode: (mode) =>
    set((state) => ({
      activeFilters: { ...state.activeFilters, connectionMode: mode },
    })),

  setHarmonyThreshold: (v) =>
    set((state) => ({
      activeFilters: { ...state.activeFilters, harmonyThreshold: v },
    })),

  setContrastThreshold: (v) =>
    set((state) => ({
      activeFilters: { ...state.activeFilters, contrastThreshold: v },
    })),

  toggleFilter: (type, value) =>
    set((state) => {
      const current = state.activeFilters[type];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return {
        activeFilters: { ...state.activeFilters, [type]: next },
      };
    }),

  clearFilters: () => set({ activeFilters: { ...defaultFilters } }),
}));
