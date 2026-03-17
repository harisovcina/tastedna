import { useState } from 'react';
import { Clock, Users, ExternalLink } from 'lucide-react';
import type { RecipeByIngredient, RecipeDetails } from '../../services/spoonacular';
import { getRecipeInfo } from '../../services/spoonacular';

interface Props {
  recipe: RecipeByIngredient;
  onExploreIngredient?: (name: string) => void;
}

export function RecipeCard({ recipe, onExploreIngredient }: Props) {
  const [details, setDetails] = useState<RecipeDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const handleExpand = async () => {
    if (expanded) {
      setExpanded(false);
      return;
    }
    setExpanded(true);
    if (!details) {
      setLoading(true);
      try {
        const info = await getRecipeInfo(recipe.id);
        setDetails(info);
      } catch {
        // silently fail — card still shows basic info
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="bg-[var(--bg)] border border-[var(--border-light)] hover:border-[var(--border)] rounded-lg overflow-hidden transition-colors">
      {/* Main row */}
      <button
        onClick={handleExpand}
        className="w-full flex items-center gap-3 p-2.5 text-left"
      >
        {/* Thumbnail */}
        <div className="w-[60px] h-[60px] rounded-md overflow-hidden shrink-0 bg-[var(--hover-bg)]">
          {!imgError ? (
            <img
              src={recipe.image}
              alt={recipe.title}
              className="w-full h-full object-cover"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-lg text-[var(--fg-dim)]" aria-label="No recipe image">
              🍽
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-[var(--fg)] line-clamp-2 leading-tight">
            {recipe.title}
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-[10px] text-[var(--fg-muted)]">
            <span className="inline-flex items-center gap-0.5">
              <span className="text-emerald-600 font-semibold">{recipe.usedIngredientCount}</span>
              <span>matched</span>
            </span>
            {recipe.missedIngredientCount > 0 && (
              <>
                <span className="text-[var(--fg-dim)]">&middot;</span>
                <span>{recipe.missedIngredientCount} extra needed</span>
              </>
            )}
          </div>
        </div>

        {/* Expand chevron */}
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          className={`shrink-0 text-[var(--fg-dim)] transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
        >
          <path d="M3 5L7 9L11 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* Expanded details */}
      {expanded && (
        <div className="px-3 pb-3 border-t border-[var(--border-light)]">
          {loading ? (
            <div className="py-4 text-center text-xs text-[var(--fg-dim)]">Loading details...</div>
          ) : details ? (
            <div className="pt-2.5 space-y-2.5">
              {/* Meta row */}
              <div className="flex items-center gap-3 text-[11px] text-[var(--fg-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Clock size={11} />
                  {details.readyInMinutes} min
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users size={11} />
                  {details.servings} servings
                </span>
                {details.cuisines.length > 0 && (
                  <span>{details.cuisines.join(', ')}</span>
                )}
              </div>

              {/* Ingredient pills */}
              <div className="flex flex-wrap gap-1">
                {recipe.usedIngredients.map((ing) => (
                  <span
                    key={ing.id}
                    className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-emerald-50 text-emerald-700 border border-emerald-200"
                  >
                    {ing.name}
                  </span>
                ))}
                {recipe.missedIngredients.map((ing) =>
                  onExploreIngredient ? (
                    <button
                      key={ing.id}
                      onClick={() => onExploreIngredient(ing.name)}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium rounded bg-amber-50 text-amber-700 border border-amber-200/60 hover:bg-amber-100 hover:border-amber-300 transition-colors"
                    >
                      {ing.name}
                      <span className="text-[8px] opacity-50">+</span>
                    </button>
                  ) : (
                    <span
                      key={ing.id}
                      className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-[var(--hover-bg)] text-[var(--fg-muted)] border border-[var(--border-light)]"
                    >
                      {ing.name}
                    </span>
                  ),
                )}
              </div>

              {/* Diet tags */}
              {details.diets.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {details.diets.map((d) => (
                    <span
                      key={d}
                      className="px-1.5 py-0.5 text-[9px] uppercase tracking-wide font-semibold rounded bg-[#374151] text-white"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              )}

              {/* Source link */}
              <a
                href={details.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors"
              >
                <ExternalLink size={11} />
                View full recipe on {details.sourceName || 'source'}
              </a>
            </div>
          ) : (
            <div className="py-3 text-center text-xs text-[var(--fg-dim)]">
              Could not load details
            </div>
          )}
        </div>
      )}
    </div>
  );
}
