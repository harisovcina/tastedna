/**
 * Blueprint store — persists to server API, falls back to localStorage for unauthenticated users
 */

import { create } from 'zustand';
import { API_BASE } from '../lib/constants';
import { toast } from './toastStore';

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
  userId?: string;
  title: string;
  description?: string | null;
  ingredientIds: string[];
  isPublic: boolean;
  forkedFrom?: string | null;
  forkCount: number;
  viewCount: number;
  metadata: BlueprintMetadata;
  createdAt: string;
  updatedAt: string;
  user?: {
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
  commentCount?: number;
}

interface BlueprintStore {
  blueprints: Blueprint[];
  isLoading: boolean;

  fetchBlueprints: () => Promise<void>;
  saveBlueprint: (data: { id?: string; name: string; ingredientIds: string[]; metadata: BlueprintMetadata }) => Promise<Blueprint>;
  updateBlueprint: (id: string, updates: Partial<Pick<Blueprint, 'title' | 'metadata' | 'ingredientIds' | 'description' | 'isPublic'>>) => Promise<void>;
  deleteBlueprint: (id: string) => Promise<void>;
  getBlueprint: (id: string) => Blueprint | undefined;
}

const STORAGE_KEY = 'tastedna_blueprints';

/** Load legacy localStorage blueprints for migration */
function loadLegacy(): Blueprint[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return parsed.map((bp: any) => ({
      ...bp,
      title: bp.name || bp.title || 'Untitled',
      isPublic: true,
      forkCount: 0,
      viewCount: 0,
    }));
  } catch {
    return [];
  }
}

async function apiFetch(path: string, opts?: RequestInit) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  return res;
}

export const useBlueprintStore = create<BlueprintStore>((set, get) => ({
  blueprints: [],
  isLoading: false,

  fetchBlueprints: async () => {
    set({ isLoading: true });
    try {
      const res = await apiFetch('/api/blueprints/mine');
      if (res.ok) {
        const blueprints = await res.json();
        set({ blueprints, isLoading: false });

        // Migrate localStorage blueprints if any exist
        const legacy = loadLegacy();
        if (legacy.length > 0) {
          for (const bp of legacy) {
            await apiFetch('/api/blueprints', {
              method: 'POST',
              body: JSON.stringify({
                title: bp.title,
                ingredientIds: bp.ingredientIds,
                metadata: bp.metadata,
                isPublic: true,
              }),
            });
          }
          localStorage.removeItem(STORAGE_KEY);
          // Re-fetch to get server IDs
          const res2 = await apiFetch('/api/blueprints/mine');
          if (res2.ok) {
            set({ blueprints: await res2.json() });
          }
          console.log(`[blueprints] Migrated ${legacy.length} blueprints from localStorage`);
        }
      } else {
        // Not authenticated — use localStorage as fallback
        set({ blueprints: loadLegacy(), isLoading: false });
      }
    } catch {
      set({ blueprints: loadLegacy(), isLoading: false });
    }
  },

  saveBlueprint: async (data) => {
    const payload = {
      title: data.name,
      ingredientIds: data.ingredientIds,
      metadata: data.metadata,
      isPublic: true,
    };

    try {
      // If we already have an id for this save session, update in place
      if (data.id) {
        const res = await apiFetch(`/api/blueprints/${data.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const blueprint = await res.json();
          set((state) => ({
            blueprints: state.blueprints.map((bp) => (bp.id === blueprint.id ? blueprint : bp)),
          }));
          return blueprint;
        }
      }

      const res = await apiFetch('/api/blueprints', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const blueprint = await res.json();
        set((state) => {
          const without = state.blueprints.filter((bp) => bp.id !== blueprint.id);
          return { blueprints: [blueprint, ...without] };
        });
        return blueprint;
      }
    } catch { /* fall through to localStorage */ }

    // Fallback: localStorage
    const now = new Date().toISOString();
    const blueprint: Blueprint = {
      id: crypto.randomUUID(),
      title: data.name,
      ingredientIds: data.ingredientIds,
      isPublic: true,
      forkCount: 0,
      viewCount: 0,
      metadata: data.metadata,
      createdAt: now,
      updatedAt: now,
    };
    set((state) => {
      const next = [blueprint, ...state.blueprints];
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
      return { blueprints: next };
    });
    return blueprint;
  },

  updateBlueprint: async (id, updates) => {
    try {
      const res = await apiFetch(`/api/blueprints/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const updated = await res.json();
        set((state) => ({
          blueprints: state.blueprints.map((bp) => bp.id === id ? { ...bp, ...updated } : bp),
        }));
        return;
      }
    } catch { /* fall through */ }

    // Fallback: local update
    set((state) => ({
      blueprints: state.blueprints.map((bp) =>
        bp.id === id ? { ...bp, ...updates, updatedAt: new Date().toISOString() } : bp,
      ),
    }));
  },

  deleteBlueprint: async (id) => {
    // Optimistic: remove from UI immediately
    set((state) => {
      const next = state.blueprints.filter((bp) => bp.id !== id);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
      return { blueprints: next };
    });

    try {
      const res = await apiFetch(`/api/blueprints/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        console.error('[blueprints] Delete failed:', res.status, data);
        toast.error(`Delete failed: ${data.error || res.statusText}`);
        // Re-fetch to restore server state
        get().fetchBlueprints();
      }
    } catch (err) {
      console.error('[blueprints] Delete error:', err);
      toast.error('Failed to delete blueprint');
      get().fetchBlueprints();
    }
  },

  getBlueprint: (id) => {
    return get().blueprints.find((bp) => bp.id === id);
  },
}));
