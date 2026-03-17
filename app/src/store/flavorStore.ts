import { create } from 'zustand';
import type { Ingredient, Compound, Pairing, ActiveFilters, ConnectionMode } from '../types/flavor';
import { loadFlavorData } from '../utils/dataLoader';
import { slugify } from '../utils/slugify';
import { getTraditionalScore } from '../utils/traditionalPairings';

interface FlavorStore {
  ingredients: Ingredient[];
  ingredientMap: Map<string, Ingredient>;
  compounds: Compound[];
  compoundMap: Map<string, Compound>;
  pairings: Pairing[];
  pairingIndex: Map<string, Pairing[]>;
  slugMap: Map<string, string>;
  idToSlug: Map<string, string>;
  isLoading: boolean;
  selectedIngredients: Set<string>;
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

  // Intro animation
  introAnimDone: boolean;
  setIntroAnimDone: () => void;

  // Free tier limits
  freeViewsUsed: number;
  freeViewsLimit: number;
  showPaywall: boolean;
  setShowPaywall: (v: boolean) => void;
  recordView: () => void;

  // Pro toggle (temporary, remove when real auth is in place)
  isPro: boolean;
  togglePro: () => void;

  loadData: () => Promise<void>;
  selectIngredient: (id: string | null) => void;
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

export const useFlavorStore = create<FlavorStore>((set) => ({
  ingredients: [],
  ingredientMap: new Map(),
  compounds: [],
  compoundMap: new Map(),
  pairings: [],
  pairingIndex: new Map(),
  slugMap: new Map(),
  idToSlug: new Map(),
  isLoading: true,
  selectedIngredients: new Set<string>(),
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

  // Intro animation
  introAnimDone: false,
  setIntroAnimDone: () => set({ introAnimDone: true }),

  // Free tier limits
  freeViewsUsed: (() => {
    try {
      const stored = localStorage.getItem('tastedna_views');
      if (!stored) return 0;
      const { count, date } = JSON.parse(stored);
      // Reset if it's a new day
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

  // Pro toggle (temporary)
  isPro: false,
  togglePro: () =>
    set((state) => {
      const next = !state.isPro;
      // When toggling back to free, reset views for testing
      if (!next) {
        try { localStorage.removeItem('tastedna_views'); } catch {}
        return { isPro: next, freeViewsUsed: 0, showPaywall: false };
      }
      return { isPro: next, showPaywall: false };
    }),

  loadData: async () => {
    set({ isLoading: true });
    const data = await loadFlavorData();

    const ingredientMap = new Map<string, Ingredient>(
      data.ingredients.map((i) => [i.id, i])
    );

    // Enrich pairings with traditionalScore
    // First compute maxTotalCuisineFreq across all pairings
    let maxTotalCuisineFreq = 0;
    for (const p of data.pairings) {
      const totalFreq = Object.values(p.cuisineFrequency).reduce((s, v) => s + v, 0);
      if (totalFreq > maxTotalCuisineFreq) maxTotalCuisineFreq = totalFreq;
    }

    for (const p of data.pairings) {
      const nameA = ingredientMap.get(p.ingredientA)?.name ?? '';
      const nameB = ingredientMap.get(p.ingredientB)?.name ?? '';
      const normalizedOverlap = p.overlapScore; // already 0-1
      const totalCuisineFreq = Object.values(p.cuisineFrequency).reduce((s, v) => s + v, 0);
      const normalizedCuisineFreq = maxTotalCuisineFreq > 0 ? totalCuisineFreq / maxTotalCuisineFreq : 0;
      const curatedScore = getTraditionalScore(nameA, nameB);
      p.traditionalScore = 0.4 * normalizedOverlap + 0.3 * normalizedCuisineFreq + 0.3 * curatedScore;
    }

    const pairingIndex = new Map<string, Pairing[]>();
    for (const p of data.pairings) {
      if (!pairingIndex.has(p.ingredientA)) pairingIndex.set(p.ingredientA, []);
      if (!pairingIndex.has(p.ingredientB)) pairingIndex.set(p.ingredientB, []);
      pairingIndex.get(p.ingredientA)!.push(p);
      pairingIndex.get(p.ingredientB)!.push(p);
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
      pairings: data.pairings,
      pairingIndex,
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
      // Clearing selection is always allowed
      if (!id) return { selectedIngredients: new Set<string>(), selectedCompound: null };
      // Pro users have no limits
      if (state.isPro) return { selectedIngredients: new Set([id]), selectedCompound: null };
      // Free users: check limit
      if (state.freeViewsUsed >= state.freeViewsLimit) {
        return { showPaywall: true };
      }
      // Record the view
      const next = state.freeViewsUsed + 1;
      try {
        localStorage.setItem('tastedna_views', JSON.stringify({ count: next, date: new Date().toDateString() }));
      } catch {}
      return { selectedIngredients: new Set([id]), selectedCompound: null, freeViewsUsed: next };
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
