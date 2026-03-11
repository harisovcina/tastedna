import { useEffect, useRef, useState, useCallback } from 'react';
import gsap from 'gsap';
import { ChefHat, X, ArrowLeft, Sparkles, AlertCircle } from 'lucide-react';
import type { RecipeByIngredient } from '../../services/spoonacular';
import { findByIngredients } from '../../services/spoonacular';
import { RecipeCard } from './RecipeCard';

interface Props {
  ingredients: string[];
  onClose: () => void;
}

export function RecipeModal({ ingredients: initial, onClose }: Props) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [searchIngredients, setSearchIngredients] = useState<string[]>(initial);
  const [recipes, setRecipes] = useState<RecipeByIngredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[][]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  // ── Callbacks (defined before effects that reference them) ──

  const handleClose = useCallback(() => {
    if (!overlayRef.current || !modalRef.current) { onClose(); return; }
    gsap.to(modalRef.current, {
      scale: 0.95, opacity: 0, y: 16,
      duration: 0.2, ease: 'power2.in',
    });
    gsap.to(overlayRef.current, {
      opacity: 0, duration: 0.25, ease: 'power2.in',
      onComplete: onClose,
    });
  }, [onClose]);

  const exploreIngredient = useCallback((name: string) => {
    const norm = name.toLowerCase();
    if (searchIngredients.some((s) => s.toLowerCase() === norm)) return;
    setHistory((h) => [...h, searchIngredients]);
    setSearchIngredients((prev) => [...prev, name]);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [searchIngredients]);

  const removeIngredient = useCallback((name: string) => {
    setSearchIngredients((prev) => {
      const next = prev.filter((s) => s.toLowerCase() !== name.toLowerCase());
      return next.length > 0 ? next : prev;
    });
  }, []);

  const goBack = useCallback(() => {
    const prev = history[history.length - 1];
    if (prev) {
      setSearchIngredients(prev);
      setHistory((h) => h.slice(0, -1));
    }
  }, [history]);

  // ── Effects ──

  // Entrance animation
  useEffect(() => {
    if (!overlayRef.current || !modalRef.current) return;
    gsap.fromTo(overlayRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.3, ease: 'power2.out' },
    );
    gsap.fromTo(modalRef.current,
      { scale: 0.92, opacity: 0, y: 24 },
      { scale: 1, opacity: 1, y: 0, duration: 0.45, ease: 'back.out(1.4)', delay: 0.05 },
    );
  }, []);

  // Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose]);

  // Fetch recipes
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const results = await findByIngredients(searchIngredients, 12);
        if (cancelled) return;
        setRecipes(results);

        // Build suggestions from frequently-missed ingredients
        const freq = new Map<string, number>();
        for (const r of results) {
          for (const ing of r.missedIngredients) {
            const n = ing.name.toLowerCase();
            if (!searchIngredients.some((s) => s.toLowerCase() === n)) {
              freq.set(n, (freq.get(n) || 0) + 1);
            }
          }
        }
        setSuggestions(
          [...freq.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([n]) => n),
        );
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to fetch recipes');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [searchIngredients]);

  // Stagger recipe cards in after loading
  useEffect(() => {
    if (loading || !scrollRef.current) return;
    const cards = scrollRef.current.querySelectorAll('.recipe-card');
    if (cards.length === 0) return;
    gsap.fromTo(cards,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out', stagger: 0.04 },
    );
  }, [loading, recipes]);

  // ── Render ──

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-[680px] max-h-[80vh] bg-[var(--bg-panel)] rounded-2xl flex flex-col overflow-hidden"
        style={{ boxShadow: '0 25px 60px -12px rgba(0,0,0,0.2), 0 0 0 1px rgba(0,0,0,0.06)' }}
      >
        {/* Accent bar */}
        <div className="h-[3px] shrink-0 bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-500" />

        {/* ── Header ── */}
        <div
          className="relative px-5 sm:px-6 pt-4 pb-3.5 shrink-0 border-b border-[var(--border-light)]"
          style={{ background: 'linear-gradient(180deg, rgba(16,185,129,0.03) 0%, transparent 100%)' }}
        >
          {/* Close */}
          <button
            onClick={handleClose}
            className="absolute top-3.5 right-3.5 w-8 h-8 flex items-center justify-center rounded-full text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
          >
            <X size={16} />
          </button>

          <div className="flex items-center gap-3 mb-3">
            {history.length > 0 && (
              <button
                onClick={goBack}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors shrink-0"
                title="Back to previous search"
              >
                <ArrowLeft size={15} />
              </button>
            )}
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/60 flex items-center justify-center shrink-0">
              <ChefHat size={20} className="text-emerald-600" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] font-bold text-[var(--fg)] leading-tight">Recipe Discovery</h2>
              <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                {history.length > 0
                  ? `Step ${history.length + 1} — click ingredients to explore`
                  : 'Explore recipes with your ingredients'}
              </p>
            </div>
          </div>

          {/* Search ingredient pills */}
          <div className="flex flex-wrap gap-1.5">
            {searchIngredients.map((name) => (
              <span
                key={name}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60"
              >
                {name}
                {searchIngredients.length > 1 && (
                  <button
                    onClick={() => removeIngredient(name)}
                    className="ml-0.5 w-3.5 h-3.5 flex items-center justify-center rounded-full hover:bg-emerald-200/60 transition-colors text-emerald-500"
                  >
                    <X size={9} />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* ── Scrollable Content ── */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
          {loading && (
            <div className="py-16 text-center">
              <div className="inline-block w-6 h-6 border-2 border-emerald-200 border-t-emerald-500 rounded-full animate-spin" />
              <p className="mt-3 text-xs text-[var(--fg-dim)] font-medium">Searching recipes...</p>
            </div>
          )}

          {error && (
            <div className="py-12 text-center">
              <AlertCircle size={24} className="mx-auto text-[var(--fg-dim)] mb-2" />
              <p className="text-sm text-[var(--fg-muted)]">{error}</p>
            </div>
          )}

          {!loading && !error && recipes.length === 0 && (
            <div className="py-12 text-center">
              <div className="text-3xl mb-3">🍽</div>
              <p className="text-sm font-medium text-[var(--fg-muted)]">No recipes found</p>
              <p className="text-xs text-[var(--fg-dim)] mt-1">Try removing an ingredient or exploring different ones</p>
            </div>
          )}

          {!loading && !error && (
            <div className="space-y-2">
              {recipes.map((r) => (
                <div key={r.id} className="recipe-card">
                  <RecipeCard recipe={r} onExploreIngredient={exploreIngredient} />
                </div>
              ))}
            </div>
          )}

          {/* Explore more suggestions */}
          {!loading && !error && suggestions.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[var(--border-light)]">
              <div className="flex items-center gap-1.5 mb-2.5">
                <Sparkles size={12} className="text-amber-500" />
                <span className="text-[10px] font-bold tracking-wider text-[var(--fg-dim)] uppercase">
                  Explore more
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((name) => (
                  <button
                    key={name}
                    onClick={() => exploreIngredient(name)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200/60 hover:bg-amber-100 hover:border-amber-300 transition-colors"
                  >
                    + {name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        {!loading && recipes.length > 0 && (
          <div className="px-5 sm:px-6 py-2.5 border-t border-[var(--border-light)] shrink-0 flex items-center justify-between">
            <span className="text-[10px] text-[var(--fg-dim)] font-mono">
              Powered by Spoonacular
            </span>
            <span className="text-[10px] text-[var(--fg-dim)] font-mono tabular-nums">
              {recipes.length} results
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
