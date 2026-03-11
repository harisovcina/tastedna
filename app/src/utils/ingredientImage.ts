export function getIngredientImageUrl(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-');
  return `/images/ingredients/${slug}.webp`;
}
