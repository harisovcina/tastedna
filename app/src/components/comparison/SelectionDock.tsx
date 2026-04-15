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
      const el = dockRef.current;
      return () => {
        tween.kill();
        // StrictMode double-invokes this effect; if the tween is killed before
        // completing, the element would stay at opacity:0. Snap to final state.
        if (el) gsap.set(el, { clearProps: 'transform,opacity,scale' });
      };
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
        <div className="fixed bottom-6 left-6 z-50">
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-3 pl-4 pr-5 py-3.5 rounded-2xl border border-white/20 select-none transition-all hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]"
            style={{
              background: 'rgba(255,255,255,0.75)',
              backdropFilter: 'blur(24px) saturate(1.8)',
              WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.12), 0 0 0 1px rgba(0,0,0,0.04)',
            }}
          >
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center shadow-md">
              <FlaskConical size={20} className="text-white" strokeWidth={2.5} />
            </div>

            <div className="min-w-0 text-left">
              <div className="flex items-center gap-1.5">
                <span className="text-[14px] font-bold text-[var(--fg)] leading-tight">
                  Flavor Lab
                </span>
              </div>
              <div className="text-[12px] text-[var(--fg-muted)] leading-tight mt-0.5">
                Build ingredient palettes
              </div>
            </div>
            <ArrowRight size={14} className="text-[var(--fg-dim)] shrink-0" />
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
        className="fixed bottom-6 left-6 z-50 w-auto"
      >
        <div
          className="flex items-center gap-3.5 pl-3 pr-3 py-3 rounded-2xl border border-white/20 shadow-xl"
          style={{
            background: 'rgba(255,255,255,0.80)',
            backdropFilter: 'blur(24px) saturate(1.8)',
            WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
            boxShadow: '0 12px 40px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.05)',
          }}
        >
          {/* Avatar stack */}
          <div className="flex -space-x-2 shrink-0">
            {visibleIngredients.map((ing) => {
              const color = groupColor(getFoodGroup(ing.category).groupId);
              return (
                <div
                  key={ing.id}
                  className="w-10 h-10 rounded-full border-[3px] border-white flex items-center justify-center text-[12px] font-bold text-white shadow-md"
                  style={{ backgroundColor: color }}
                  title={ing.name}
                >
                  {ing.name[0]?.toUpperCase()}
                </div>
              );
            })}
            {overflow > 0 && (
              <div className="w-10 h-10 rounded-full border-[3px] border-white bg-[#f3f4f6] flex items-center justify-center text-[12px] font-bold text-[#6b7280] shadow-md">
                +{overflow}
              </div>
            )}
          </div>

          {/* Open Lab CTA */}
          <button
            onClick={() => setModalOpen(true)}
            className="shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold transition-all bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:from-amber-600 hover:to-amber-700 shadow-md hover:shadow-lg active:scale-[0.97]"
          >
            Open Flavor Lab
            <ArrowRight size={14} strokeWidth={2.5} />
          </button>

          {/* Clear */}
          <button
            onClick={(e) => { e.stopPropagation(); clearComparison(); }}
            aria-label="Clear all ingredients from Flavor Lab"
            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-black/5 transition-colors"
          >
            <X size={15} />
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
