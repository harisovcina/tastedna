import * as d3 from 'd3';

// Food-group palette: 12 colors mapped to food supergroups
// 0: Fruit, 1: Vegetables, 2: Herbs, 3: Spices, 4: Aromatics,
// 5: Nuts & Legumes, 6: Grains, 7: Dairy, 8: Meat, 9: Seafood,
// 10: Beverages, 11: Plants & Other
const GROUP_PALETTE = [
  '#e07a5f', // 0: Fruit — terracotta
  '#81b29a', // 1: Vegetables — sage green
  '#2a9d8f', // 2: Herbs — teal
  '#e76f51', // 3: Spices — burnt orange
  '#c084fc', // 4: Aromatics — lavender
  '#bc6c25', // 5: Nuts & Legumes — amber brown
  '#f2cc8f', // 6: Grains — golden wheat
  '#dda15e', // 7: Dairy — warm tan
  '#a44a3f', // 8: Meat — wine red
  '#264653', // 9: Seafood — dark teal
  '#3d405b', // 10: Beverages — deep navy
  '#606c38', // 11: Plants & Other — olive green
];

export function groupColor(groupId: number): string {
  return GROUP_PALETTE[groupId % GROUP_PALETTE.length];
}

export function chordColor(colorA: string, colorB: string): string {
  const a = d3.color(colorA);
  const b = d3.color(colorB);
  if (!a || !b) return '#555';
  return d3.interpolateRgb(colorA, colorB)(0.5);
}

export function dimmedColor(color: string, opacity = 0.15): string {
  const c = d3.color(color);
  if (!c) return color;
  c.opacity = opacity;
  return c.formatRgb();
}

export function highlightColor(color: string): string {
  const hsl = d3.hsl(color);
  hsl.s = Math.min(1, hsl.s * 1.3);
  hsl.l = Math.min(0.75, hsl.l * 1.2);
  return hsl.formatRgb();
}
