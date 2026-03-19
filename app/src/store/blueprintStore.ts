import { create } from 'zustand';

export interface BlueprintMetadata {
  overallHarmony: number;
  connectionSummary: {
    harmony: number;
    contrast: number;
    bridge: number;
    classic: number;
    total: number;
  };
  notes?: string;
}

export interface Blueprint {
  id: string;
  name: string;
  ingredientIds: string[];
  metadata: BlueprintMetadata;
  createdAt: string;
  updatedAt: string;
}

interface BlueprintStore {
  blueprints: Blueprint[];

  saveBlueprint: (blueprint: Omit<Blueprint, 'id' | 'createdAt' | 'updatedAt'>) => Blueprint;
  updateBlueprint: (id: string, updates: Partial<Pick<Blueprint, 'name' | 'metadata' | 'ingredientIds'>>) => void;
  deleteBlueprint: (id: string) => void;
  getBlueprint: (id: string) => Blueprint | undefined;
}

const STORAGE_KEY = 'tastedna_blueprints';

function loadFromStorage(): Blueprint[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Blueprint[];
  } catch {
    return [];
  }
}

function saveToStorage(blueprints: Blueprint[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(blueprints));
  } catch { /* storage full or unavailable */ }
}

export const useBlueprintStore = create<BlueprintStore>((set, get) => ({
  blueprints: loadFromStorage(),

  saveBlueprint: (data) => {
    const now = new Date().toISOString();
    const blueprint: Blueprint = {
      ...data,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };

    set((state) => {
      const next = [blueprint, ...state.blueprints];
      saveToStorage(next);
      return { blueprints: next };
    });

    return blueprint;
  },

  updateBlueprint: (id, updates) => {
    set((state) => {
      const next = state.blueprints.map((bp) =>
        bp.id === id
          ? { ...bp, ...updates, updatedAt: new Date().toISOString() }
          : bp,
      );
      saveToStorage(next);
      return { blueprints: next };
    });
  },

  deleteBlueprint: (id) => {
    set((state) => {
      const next = state.blueprints.filter((bp) => bp.id !== id);
      saveToStorage(next);
      return { blueprints: next };
    });
  },

  getBlueprint: (id) => {
    return get().blueprints.find((bp) => bp.id === id);
  },
}));
