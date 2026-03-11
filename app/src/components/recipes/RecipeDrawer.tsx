import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ChefHat, X, AlertCircle } from 'lucide-react';
import type { RecipeByIngredient } from '../../services/spoonacular';
import { findByIngredients } from '../../services/spoonacular';
import { RecipeCard } from './RecipeCard';

gsap.registerPlugin(useGSAP);

interface Props {
  /** Ingredient names to search recipes for */
  ingredients: string[];
  onClose: () => void;
}

export function RecipeDrawer({ ingredients, onClose }: Props) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const [recipes, setRecipes] = useState<RecipeByIngredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Entrance animation
  useGSAP(() => {
    if (!drawerRef.current) return;
    gsap.from(drawerRef.current, {
      y: '100%',
      ease: 'power3.out',
      duration: 0.4,
    });
  }, { scope: drawerRef });

  // Fetch recipes
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const results = await findByIngredients(ingredients, 8);
        if (!cancelled) setRecipes(results);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to fetch recipes');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [ingredients]);

  const handleClose = () => {
    if (!drawerRef.current) {
      onClose();
      return;
    }
    gsap.to(drawerRef.current, {
      y: '100%',
      ease: 'power2.in',
      duration: 0.25,
      onComplete: onClose,
    });
  };

  const label = ingredients.length === 1
    ? ingredients[0]
    : `${ingredients[0]} + ${ingredients[1]}`;

  return (
    <div
      ref={drawerRef}
      className="absolute bottom-0 left-0 right-0 z-30 max-h-[70vh] bg-[var(--bg-panel)] border-t border-[var(--border)] rounded-t-2xl shadow-lg flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-light)] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[var(--hover-bg)] flex items-center justify-center">
            <ChefHat size={16} className="text-[var(--fg-muted)]" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[var(--fg)]">Recipes</h3>
            <p className="text-[11px] text-[var(--fg-muted)]">
              with {label}
            </p>
          </div>
        </div>

        <button
          onClick={handleClose}
          className="w-8 h-8 flex items-center justify-center rounded-full text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
        >
          <X size={16} />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-5 py-3.5 space-y-2">
        {loading && (
          <div className="py-12 text-center">
            <div className="inline-block w-5 h-5 border-2 border-[var(--border)] border-t-[var(--fg-muted)] rounded-full animate-spin" />
            <p className="mt-2 text-xs text-[var(--fg-dim)]">Searching recipes...</p>
          </div>
        )}

        {error && (
          <div className="py-8 text-center">
            <AlertCircle size={20} className="mx-auto text-[var(--fg-dim)]" />
            <p className="mt-2 text-xs text-[var(--fg-muted)]">{error}</p>
          </div>
        )}

        {!loading && !error && recipes.length === 0 && (
          <div className="py-8 text-center text-xs text-[var(--fg-dim)]">
            No recipes found for {label}
          </div>
        )}

        {!loading && !error && recipes.map((r) => (
          <RecipeCard key={r.id} recipe={r} />
        ))}
      </div>

      {/* Footer */}
      {!loading && recipes.length > 0 && (
        <div className="px-5 py-2.5 border-t border-[var(--border-light)] text-center">
          <span className="text-[10px] text-[var(--fg-dim)]">
            Powered by Spoonacular &middot; {recipes.length} results
          </span>
        </div>
      )}
    </div>
  );
}
