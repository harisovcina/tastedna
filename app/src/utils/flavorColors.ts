// Flavor profile color mapping — shared across compound/knowledge views
export const FLAVOR_COLORS: Record<string, string> = {
  sweet: '#f2cc8f',
  bitter: '#606c38',
  sour: '#81b29a',
  salty: '#94a3b8',
  umami: '#e07a5f',
  spicy: '#e76f51',
  floral: '#c084fc',
  fruity: '#fb923c',
  nutty: '#bc6c25',
  woody: '#774936',
  earthy: '#a44a3f',
  smoky: '#3d405b',
  herbal: '#2a9d8f',
  citrus: '#dda15e',
  sulfurous: '#264653',
  minty: '#34d399',
  creamy: '#fde68a',
  roasted: '#92400e',
  green: '#4ade80',
  fresh: '#67e8f9',
  waxy: '#a78bfa',
  fatty: '#fbbf24',
  tropical: '#f472b6',
  rose: '#fb7185',
  balsam: '#d97706',
};

export function getFlavorColor(profile: string): string {
  const lower = profile.toLowerCase();
  for (const [key, color] of Object.entries(FLAVOR_COLORS)) {
    if (lower.includes(key)) return color;
  }
  return '#6b7280';
}
