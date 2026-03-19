import { useRef, useEffect } from 'react';
import gsap from 'gsap';
import { X, ArrowRight, FlaskConical, Plus } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useFlavorStore } from '../../store/flavorStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import type { Ingredient } from '../../types/flavor';
import { ComparisonModal } from './ComparisonModal';

const MAX_AVATARS = 4;

export function SelectionDock() {
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const clearComparison = useFlavorStore((s) => s.clearComparison);
  const modalOpen = useFlavorStore((s) => s.flavorLabOpen);
  const setModalOpen = useFlavorStore((s) => s.setFlavorLabOpen);
  const dockRef = useRef<HTMLDivElement>(null);
  const prevCount = useRef(0);

  const ingredients: Ingredient[] = [];
  for (const id of comparisonSet) {
    const ing = ingredientMap.get(id);
    if (ing) ingredients.push(ing);
  }

  // Entrance animation when first ingredient is added
  useEffect(() => {
    if (!dockRef.current || ingredients.length === 0) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prevCount.current === 0 && !prefersReducedMotion) {
      const tween = gsap.fromTo(dockRef.current,
        { y: 48, opacity: 0, scale: 0.92 },
        { y: 0, opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(1.6)' },
      );
      prevCount.current = ingredients.length;
      return () => { tween.kill(); };
    }
    prevCount.current = ingredients.length;
  }, [ingredients.length]);

  // Pulse when new ingredient added
  useEffect(() => {
    if (!dockRef.current || ingredients.length <= 1) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (ingredients.length > prevCount.current && !prefersReducedMotion) {
      const tween = gsap.fromTo(dockRef.current,
        { scale: 1.04 },
        { scale: 1, duration: 0.3, ease: 'elastic.out(1, 0.4)' },
      );
      return () => { tween.kill(); };
    }
  }, [ingredients.length]);

  // ── Empty state ──
  if (ingredients.length === 0) {
    return (
      <>
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2.5 pl-3 pr-4 py-2.5 rounded-2xl border border-white/20 select-none transition-all hover:shadow-lg active:scale-[0.98]"
            style={{
              background: 'rgba(255,255,255,0.60)',
              backdropFilter: 'blur(20px) saturate(1.6)',
              WebkitBackdropFilter: 'blur(20px) saturate(1.6)',
              boxShadow: '0 4px 24px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.03)',
            }}
          >
            <div className="w-8 h-8 rounded-full bg-[var(--fg)]/[0.06] flex items-center justify-center">
              <FlaskConical size={15} className="text-[var(--fg-muted)]" />
            </div>

            <div className="min-w-0 text-left">
              <div className="flex items-center gap-1.5">
                <span className="text-[12px] font-semibold text-[var(--fg)] leading-tight">
                  Flavor Lab
                </span>
              </div>
              <div className="text-[11px] text-[var(--fg-muted)] leading-tight mt-0.5">
                Open to explore, create, or load a blueprint
              </div>
            </div>
            <ArrowRight size={12} className="text-[var(--fg-dim)] shrink-0" />
          </button>
        </div>

        {modalOpen && createPortal(
          <ComparisonModal onClose={() => setModalOpen(false)} />,
          document.body,
        )}
      </>
    );
  }

  // ── Populated state ──
  const visibleIngredients = ingredients.slice(0, MAX_AVATARS);
  const overflow = ingredients.length - MAX_AVATARS;

  return (
    <>
      <div
        ref={dockRef}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[400px] w-auto"
      >
        <div
          className="flex items-center gap-3 pl-2 pr-2 py-2 rounded-2xl border border-white/20 shadow-xl"
          style={{
            background: 'rgba(255,255,255,0.72)',
            backdropFilter: 'blur(20px) saturate(1.6)',
            WebkitBackdropFilter: 'blur(20px) saturate(1.6)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.12), 0 0 0 1px rgba(0,0,0,0.04)',
          }}
        >
          {/* Avatar stack */}
          <div className="flex -space-x-1.5 shrink-0">
            {visibleIngredients.map((ing) => {
              const color = groupColor(getFoodGroup(ing.category).groupId);
              return (
                <div
                  key={ing.id}
                  className="w-8 h-8 rounded-full border-2 border-white flex items-center justify-center text-[11px] font-bold text-white shadow-sm"
                  style={{ backgroundColor: color }}
                  title={ing.name}
                >
                  {ing.name[0]?.toUpperCase()}
                </div>
              );
            })}
            {overflow > 0 && (
              <div className="w-8 h-8 rounded-full border-2 border-white bg-[#f3f4f6] flex items-center justify-center text-[11px] font-bold text-[#6b7280] shadow-sm">
                +{overflow}
              </div>
            )}
          </div>

          {/* Open Lab CTA */}
          <button
            onClick={() => setModalOpen(true)}
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[11px] font-bold transition-all bg-[var(--fg)] text-white hover:opacity-90 active:scale-[0.97]"
          >
            Flavor Lab
            <ArrowRight size={12} />
          </button>

          {/* Clear */}
          <button
            onClick={(e) => { e.stopPropagation(); clearComparison(); }}
            aria-label="Clear all ingredients from Flavor Lab"
            className="shrink-0 w-7 h-7 flex items-center justify-center rounded-lg text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-black/5 transition-colors"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Comparison Modal */}
      {modalOpen && createPortal(
        <ComparisonModal onClose={() => setModalOpen(false)} />,
        document.body,
      )}
    </>
  );
}
