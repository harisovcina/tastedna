import { useState, useEffect } from 'react';
import { FlaskConical, GitCompareArrows, Check } from 'lucide-react';
import type { PairingDetail } from '../../hooks/useIngredientDetails';
import { useFlavorStore } from '../../store/flavorStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { getOverlapContext } from '../../utils/categoryBaselines';

interface Props {
  detail: PairingDetail;
  mode: 'chefs' | 'science';
  /** Max recipe count across the visible list — used to scale bar in chefs mode */
  maxRecipeCount?: number;
  onCompare?: (ingredientId: string) => void;
  /** Category of the selected ingredient (for baseline context) */
  selectedCategory?: string;
}

export function PairingCard({ detail, mode, maxRecipeCount = 1, onCompare, selectedCategory }: Props) {
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const removeFromComparison = useFlavorStore((s) => s.removeFromComparison);
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const [imgError, setImgError] = useState(false);
  const [contextLabel, setContextLabel] = useState<string | null>(null);

  const { ingredient, pairing } = detail;

  // Load contextual label for compound overlap (only in science mode)
  useEffect(() => {
    if (mode !== 'science' || !selectedCategory) {
      setContextLabel(null);
      return;
    }

    const fetchContext = async () => {
      const label = await getOverlapContext(
        pairing.overlapScore,
        selectedCategory,
        ingredient.category
      );
      setContextLabel(label);
    };

    fetchContext();
  }, [mode, pairing.overlapScore, selectedCategory, ingredient.category]);
  const inLab = comparisonSet.has(ingredient.id);
  const imageUrl = getIngredientImageUrl(ingredient.name);
  const color = groupColor(getFoodGroup(ingredient.category).groupId);

  const scorePct = Math.round(pairing.overlapScore * 100);
  const recipeCount = pairing.recipeCount ?? 0;
  const isChefs = mode === 'chefs';
  const crossConfirmed = isChefs ? scorePct >= 30 : recipeCount >= 1000;

  const barWidth = isChefs
    ? (maxRecipeCount > 0 ? (recipeCount / maxRecipeCount) * 100 : 0)
    : scorePct;

  const handleLabClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    comparisonSet.has(ingredient.id)
      ? removeFromComparison(ingredient.id)
      : addToComparison(ingredient.id);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`View pairings for ${ingredient.name}`}
      className="group/card relative flex items-center gap-3 p-2.5 bg-[var(--bg)] border border-[var(--border-light)] hover:border-[var(--border)] rounded-lg cursor-pointer transition-all"
      style={{ borderLeftColor: color, borderLeftWidth: '2.5px' }}
      onClick={() => selectIngredient(ingredient.id)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectIngredient(ingredient.id); } }}
    >
      {/* Image + action badges popping out of corners */}
      <div className="relative w-[50px] h-[50px] shrink-0">
        <div className="w-full h-full overflow-hidden border border-[var(--border-light)] rounded-md">
          {!imgError ? (
            <img src={imageUrl} alt={ingredient.name} className="w-full h-full object-cover" onError={() => setImgError(true)} />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-lg font-bold" style={{ backgroundColor: '#f3f4f6', color: '#1a1a1a' }}>
              {ingredient.name[0]?.toUpperCase()}
            </div>
          )}
        </div>

        {/* Lab button — top-left corner badge */}
        <button
          onClick={handleLabClick}
          className={`group/lab absolute -top-2 -left-2 w-7 h-7 rounded-full flex items-center justify-center shadow-lg border-2 border-[var(--bg)] transition-all duration-200 z-10 ${
            inLab
              ? 'bg-emerald-500 text-white scale-100 hover:bg-emerald-600'
              : 'bg-[var(--fg)] text-white scale-0 group-hover/card:scale-100 hover:bg-emerald-500'
          }`}
        >
          <FlaskConical size={13} />
          <span className="pointer-events-none absolute left-full ml-2 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-[var(--fg)] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/lab:opacity-100 z-50">
            {inLab ? 'Remove from Flavor Lab' : 'Add to Flavor Lab'}
            <span className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-[var(--fg)]" />
          </span>
        </button>

        {/* Compare button — bottom-left corner badge */}
        {onCompare && (
          <button
            onClick={(e) => { e.stopPropagation(); onCompare(ingredient.id); }}
            className="group/cmp absolute -bottom-2 -left-2 w-7 h-7 rounded-full flex items-center justify-center shadow-lg border-2 border-[var(--bg)] bg-violet-500 text-white scale-0 group-hover/card:scale-100 hover:bg-violet-600 transition-all duration-200 z-10"
          >
            <GitCompareArrows size={13} />
            <span className="pointer-events-none absolute left-full ml-2 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-[var(--fg)] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/cmp:opacity-100 z-50">
              Compare flavors
              <span className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-[var(--fg)]" />
            </span>
          </button>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        {/* Name + tags */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[14px] font-bold text-[var(--fg)] truncate">{ingredient.name}</span>
          <div className="flex items-center gap-1 shrink-0">
            {detail.tags.includes('classic') && (
              <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-amber-50 text-amber-700 border border-amber-200/60">
                Classic
              </span>
            )}
            {detail.tags.includes('crowd-favorite') && (
              <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-rose-50 text-rose-700 border border-rose-200/60">
                Crowd Fav
              </span>
            )}
            {detail.tags.includes('surprising') && (
              <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-violet-50 text-violet-700 border border-violet-200/60">
                Surprising
              </span>
            )}
            {detail.tags.includes('substitute') && (
              <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-sky-50 text-sky-700 border border-sky-200/60">
                Substitute
              </span>
            )}
          </div>
        </div>

        {/* Bar */}
        <div className="h-1.5 rounded-full bg-[var(--border-light)] mt-1.5 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${Math.max(barWidth, 2)}%`, backgroundColor: color }}
          />
        </div>

        <div className="flex flex-col gap-0.5 mt-1">
          <div className="flex items-center gap-1 text-[11px] font-normal text-[var(--fg-dim)]">
            <span>
              {isChefs
                ? (recipeCount > 0 ? `In ${recipeCount.toLocaleString()} recipes` : 'No recipe data')
                : `${detail.sharedCompounds.length} shared compounds`}
            </span>
            {crossConfirmed && (
              <>
                <span>·</span>
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                  <Check size={8} strokeWidth={3} className="text-white" />
                </span>
                <span className="font-semibold text-[var(--fg)]">
                  {isChefs ? 'Science confirms' : 'Chefs agree'}
                </span>
              </>
            )}
          </div>
          {contextLabel && (
            <span className="text-[10px] text-[var(--fg-muted)] italic">
              {contextLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
