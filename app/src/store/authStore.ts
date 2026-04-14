/**
 * Authentication state management with Zustand
 */

import { create } from 'zustand';
import { API_BASE } from '../lib/constants';

/**
 * User profile data
 */
export interface User {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  bannerStyle: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Auth store state
 */
interface AuthState {
  user: User | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  setUser: (user: User | null) => void;
  fetchUser: () => Promise<void>;
  updateProfile: (data: { bio?: string; bannerStyle?: string }) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

/**
 * Auth store
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: false,
  error: null,

  /**
   * Set user directly (for dev/testing)
   */
  setUser: (user) => set({ user }),

  /**
   * Fetch current user from API
   */
  fetchUser: async () => {
    set({ isLoading: true, error: null });

    try {
      const response = await fetch(`${API_BASE}/api/auth/me`, {
        credentials: 'include', // Send cookies
      });

      if (response.status === 401) {
        // Not authenticated - this is OK
        set({ user: null, isLoading: false });
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to fetch user');
      }

      const user = await response.json();
      set({ user, isLoading: false });
    } catch (error) {
      console.error('[auth] Error fetching user:', error);
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch user',
        isLoading: false,
        user: null,
      });
    }
  },

  /**
   * Update profile fields (bio, bannerStyle)
   */
  updateProfile: async (data) => {
    try {
      const response = await fetch(`${API_BASE}/api/auth/me`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) throw new Error('Failed to update profile');

      const user = await response.json();
      set({ user });
    } catch (error) {
      console.error('[auth] Error updating profile:', error);
    }
  },

  /**
   * Logout user via API and clear local state
   */
  logout: async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch (error) {
      console.error('[auth] Error during logout:', error);
    }
    set({ user: null, error: null });
  },

  /**
   * Clear error message
   */
  clearError: () => set({ error: null }),
}));
