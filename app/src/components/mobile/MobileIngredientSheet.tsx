import { useRef, useEffect, useState, useCallback } from 'react';
import gsap from 'gsap';
import { X, ChefHat } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { getFlavorColor } from '../../utils/flavorColors';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { RecipeDrawer } from '../recipes/RecipeDrawer';
import type { Ingredient, Compound } from '../../types/flavor';

interface Props {
  ingredientId: string;
  onClose: () => void;
  onNavigate: (id: string) => void;
}

export function MobileIngredientSheet({ ingredientId, onClose, onNavigate }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const compoundMap = useFlavorStore((s) => s.compoundMap);
  const pairingIndex = useFlavorStore((s) => s.pairingIndex);
  const [imgError, setImgError] = useState(false);
  const [recipeIngredients, setRecipeIngredients] = useState<string[] | null>(null);

  const ingredient = ingredientMap.get(ingredientId);

  const compounds: Compound[] = [];
  if (ingredient) {
    for (const cid of ingredient.compoundIds) {
      const c = compoundMap.get(cid);
      if (c) compounds.push(c);
    }
  }

  const pairings = (pairingIndex.get(ingredientId) || [])
    .sort((a, b) => b.overlapScore - a.overlapScore)
    .slice(0, 15);

  // Flavor distribution
  const flavorCounts = new Map<string, number>();
  for (const c of compounds) {
    for (const fp of c.flavorProfile) {
      flavorCounts.set(fp, (flavorCounts.get(fp) || 0) + 1);
    }
  }
  const sortedFlavors = [...flavorCounts.entries()].sort((a, b) => b[1] - a[1]);
  const totalFlavors = sortedFlavors.reduce((s, [, c]) => s + c, 0) || 1;

  // Entrance animation
  useEffect(() => {
    if (!sheetRef.current) return;
    gsap.fromTo(sheetRef.current,
      { y: '100%' },
      { y: '0%', duration: 0.35, ease: 'power3.out' }
    );
  }, [ingredientId]);

  const handleClose = useCallback(() => {
    if (!sheetRef.current) { onClose(); return; }
    gsap.to(sheetRef.current, {
      y: '100%', duration: 0.25, ease: 'power2.in',
      onComplete: onClose,
    });
  }, [onClose]);

  if (!ingredient) return null;

  const color = groupColor(getFoodGroup(ingredient.category).groupId);
  const imageUrl = getIngredientImageUrl(ingredient.name);

  return (
    <div className="fixed inset-0 z-50 flex flex-col">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/30" onClick={handleClose} />

      {/* Sheet */}
      <div
        ref={sheetRef}
        className="absolute bottom-0 left-0 right-0 max-h-[85vh] bg-white rounded-t-2xl flex flex-col overflow-hidden"
      >
        {/* Drag handle */}
        <div className="flex justify-center py-2 shrink-0">
          <div className="w-10 h-1 bg-[var(--border)] rounded-full" />
        </div>

        {/* Close */}
        <button
          onClick={handleClose}
          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full bg-[var(--bg)] border border-[var(--border)]"
        >
          <X size={14} className="text-[var(--fg-muted)]" />
        </button>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 pb-8 hide-scrollbar">
          {/* Header */}
          <div className="flex items-start gap-4 mb-4">
            <div
              className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border-2"
              style={{ borderColor: color }}
            >
              {!imgError ? (
                <img src={imageUrl} alt={ingredient.name} className="w-full h-full object-cover" onError={() => setImgError(true)} />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xl font-bold bg-[#f3f4f6]">
                  {ingredient.name[0]?.toUpperCase()}
                </div>
              )}
            </div>
            <div className="pt-1">
              <h2 className="text-xl font-bold text-[var(--fg)]">{ingredient.name}</h2>
              <p className="text-sm text-[var(--fg-muted)]">{ingredient.category}</p>
              <div className="flex gap-2 mt-2 text-[11px] text-[var(--fg-muted)]">
                <span>{compounds.length} compounds</span>
                <span>&middot;</span>
                <span>{pairings.length} pairings</span>
                {ingredient.cuisines.length > 0 && (
                  <>
                    <span>&middot;</span>
                    <span>{ingredient.cuisines.length} cuisines</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Find Recipes button */}
          <button
            onClick={() => setRecipeIngredients([ingredient.name])}
            className="flex items-center gap-2 mb-4 px-3 py-2 bg-[var(--bg)] rounded-lg border border-[var(--border)] active:scale-[0.98] transition-transform"
          >
            <ChefHat size={14} className="text-[var(--fg-muted)]" />
            <span className="text-[12px] font-semibold text-[var(--fg)]">Find Recipes</span>
          </button>

          {/* Flavor DNA bar */}
          {sortedFlavors.length > 0 && (
            <div className="mb-5">
              <div className="text-[10px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-2">
                Flavor Profile
              </div>
              <div className="h-3 flex rounded-full overflow-hidden border border-[var(--border)]">
                {sortedFlavors.map(([flavor, count]) => (
                  <div
                    key={flavor}
                    className="h-full"
                    style={{
                      width: `${Math.max((count / totalFlavors) * 100, 1)}%`,
                      backgroundColor: getFlavorColor(flavor),
                    }}
                  />
                ))}
              </div>
              <div className="flex gap-2 mt-2 flex-wrap">
                {sortedFlavors.slice(0, 5).map(([flavor]) => (
                  <span key={flavor} className="inline-flex items-center gap-1 text-[10px] text-[var(--fg-muted)]">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getFlavorColor(flavor) }} />
                    {flavor}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Top pairings */}
          <div className="mb-5">
            <div className="text-[10px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-2">
              Best Pairings
            </div>
            <div className="space-y-1.5">
              {pairings.map((p) => {
                const otherId = p.ingredientA === ingredientId ? p.ingredientB : p.ingredientA;
                const other = ingredientMap.get(otherId);
                if (!other) return null;
                const oColor = groupColor(getFoodGroup(other.category).groupId);
                return (
                  <div
                    key={otherId}
                    className="w-full flex items-center gap-3 p-2.5 bg-[var(--bg)] rounded-lg"
                  >
                    <button
                      onClick={() => onNavigate(otherId)}
                      className="flex items-center gap-3 flex-1 min-w-0 active:scale-[0.98] transition-transform"
                    >
                      <span className="w-2 h-8 rounded-full" style={{ backgroundColor: oColor }} />
                      <div className="flex-1 min-w-0 text-left">
                        <div className="text-[12px] font-semibold text-[var(--fg)] truncate flex items-center gap-1.5">
                          {other.name}
                          {p.traditionalScore != null && p.traditionalScore >= 0.7 && (
                            <span className="px-1.5 py-0.5 text-[9px] font-semibold rounded bg-amber-100 text-amber-700 shrink-0">Classic</span>
                          )}
                        </div>
                        <div className="text-[10px] text-[var(--fg-dim)]">{p.sharedCompounds.length} shared compounds</div>
                      </div>
                      <span className="text-[11px] font-mono text-[var(--fg-muted)]">
                        {Math.round(p.overlapScore * 100)}%
                      </span>
                    </button>
                    <button
                      onClick={() => setRecipeIngredients([ingredient.name, other.name])}
                      className="w-7 h-7 flex items-center justify-center rounded-full bg-[var(--hover-bg)] active:scale-[0.92] transition-transform shrink-0"
                      title={`Recipes with ${ingredient.name} + ${other.name}`}
                    >
                      <ChefHat size={12} className="text-[var(--fg-muted)]" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cuisines */}
          {ingredient.cuisines.length > 0 && (
            <div>
              <div className="text-[10px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-2">
                Cuisines
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ingredient.cuisines.map((c) => (
                  <span key={c} className="px-2.5 py-1 bg-[var(--bg)] rounded-md text-[11px] text-[var(--fg-muted)]">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recipe Drawer overlay */}
        {recipeIngredients && (
          <RecipeDrawer
            ingredients={recipeIngredients}
            onClose={() => setRecipeIngredients(null)}
          />
        )}
      </div>
    </div>
  );
}
