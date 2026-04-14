/** Shared constants */

/** Backend API base URL */
export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV ? 'http://localhost:3001' : '');

/** Glassmorphism card style (used across profile/blueprint pages) */
export const GLASS_STYLE: React.CSSProperties = {
  background: 'rgba(255,255,255,0.80)',
  backdropFilter: 'blur(24px) saturate(1.8)',
  WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
  boxShadow: '0 8px 32px rgba(0,0,0,0.06), 0 0 0 1px rgba(0,0,0,0.03)',
};

/** Banner gradient presets for user profiles */
export const BANNER_PRESETS: { id: string; gradient: string }[] = [
  { id: 'amber', gradient: 'linear-gradient(135deg, #f59e0b, #ea580c)' },
  { id: 'ocean', gradient: 'linear-gradient(135deg, #0ea5e9, #6366f1)' },
  { id: 'forest', gradient: 'linear-gradient(135deg, #10b981, #059669)' },
  { id: 'sunset', gradient: 'linear-gradient(135deg, #f43f5e, #ec4899)' },
  { id: 'night', gradient: 'linear-gradient(135deg, #1e293b, #334155)' },
  { id: 'lavender', gradient: 'linear-gradient(135deg, #8b5cf6, #a78bfa)' },
  { id: 'peach', gradient: 'linear-gradient(135deg, #fb923c, #fbbf24)' },
  { id: 'mint', gradient: 'linear-gradient(135deg, #2dd4bf, #34d399)' },
];

/** Get banner gradient CSS string by preset ID */
export function getBannerGradient(id: string): string {
  return BANNER_PRESETS.find((p) => p.id === id)?.gradient || BANNER_PRESETS[0].gradient;
}
