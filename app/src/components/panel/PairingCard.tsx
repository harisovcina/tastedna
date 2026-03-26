import { useRef, useState } from 'react';
import { Sparkles, Repeat2, TrendingUp, FlaskConical, Users, GitCompareArrows } from 'lucide-react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { PairingDetail, PairingTag } from '../../hooks/useIngredientDetails';
import { useFlavorStore } from '../../store/flavorStore';
import { getIngredientImageUrl } from '../../utils/ingredientImage';

const TAG_STYLES: Record<PairingTag, { bg: string; text: string; label: string; icon?: typeof Sparkles }> = {
  classic:           { bg: 'bg-amber-100',   text: 'text-amber-700',   label: 'Classic' },
  popular:           { bg: 'bg-emerald-100',  text: 'text-emerald-700',  label: 'Popular', icon: TrendingUp },
  surprising:        { bg: 'bg-violet-100',  text: 'text-violet-700',  label: 'Surprising', icon: Sparkles },
  substitute:        { bg: 'bg-sky-100',     text: 'text-sky-700',     label: 'Substitute', icon: Repeat2 },
  'crowd-favorite':  { bg: 'bg-rose-100',    text: 'text-rose-700',    label: 'Crowd Favorite', icon: Users },
};

gsap.registerPlugin(useGSAP);

interface Props {
  detail: PairingDetail;
  index: number;
  onCompare?: (ingredientId: string) => void;
}

export function PairingCard({ detail, index, onCompare }: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const removeFromComparison = useFlavorStore((s) => s.removeFromComparison);
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const [imgError, setImgError] = useState(false);
  const labBtnRef = useRef<HTMLButtonElement>(null);

  const { ingredient, pairing, sharedCompounds, mode } = detail;
  const inLab = comparisonSet.has(ingredient.id);
  const imageUrl = getIngredientImageUrl(ingredient.name);
  // Mode-aware colors: warm amber for harmony, cool indigo for contrast
  const barColor = mode === 'harmony' ? '#f59e0b' : mode === 'contrast' ? '#6366f1' : '#e5e7eb';
  const accentColor = mode === 'harmony' ? '#fbbf24' : mode === 'contrast' ? '#818cf8' : undefined;
  // Stagger entrance (respects reduced motion)
  useGSAP(() => {
    if (!cardRef.current) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;
    gsap.from(cardRef.current, {
      y: 40,
      opacity: 0,
      ease: 'back.out(1.7)',
      duration: 0.4,
      delay: index * 0.08,
    });
  }, { scope: cardRef });

  const handleMouseEnter = () => {
    if (!cardRef.current) return;
    gsap.to(cardRef.current, {
      scale: 1.02,
      ease: 'power2.out',
      duration: 0.2,
    });
  };

  const handleMouseLeave = () => {
    if (!cardRef.current) return;
    gsap.to(cardRef.current, {
      scale: 1,
      ease: 'power2.out',
      duration: 0.2,
    });
  };

  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      aria-label={`View pairings for ${ingredient.name}`}
      className="group/card relative flex items-center gap-3 p-2.5 bg-[var(--bg)] border border-[var(--border-light)] hover:border-[var(--border)] rounded-lg cursor-pointer transition-colors"
      style={accentColor ? { borderLeftColor: accentColor, borderLeftWidth: '2.5px' } : undefined}
      onClick={() => selectIngredient(ingredient.id)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectIngredient(ingredient.id); } }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Tags — top right */}
      {detail.tags.length > 0 && (
        <div className="absolute top-1.5 right-1.5 flex gap-1">
          {detail.tags.map((tag) => {
            const s = TAG_STYLES[tag];
            const Icon = s.icon;
            return (
              <span key={tag} className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold rounded ${s.bg} ${s.text}`}>
                {Icon && <Icon size={8} />}
                {s.label}
              </span>
            );
          })}
        </div>
      )}

      {/* Image + Lab badge */}
      <div className="group/img relative w-[50px] h-[50px] shrink-0">
        <div className="w-full h-full overflow-hidden border border-[var(--border-light)] rounded-md">
          {!imgError ? (
            <img
              src={imageUrl}
              alt={ingredient.name}
              className="w-full h-full object-cover"
              onError={() => setImgError(true)}
            />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center text-lg font-bold"
              style={{ backgroundColor: '#f3f4f6', color: '#1a1a1a' }}
            >
              {ingredient.name[0]?.toUpperCase()}
            </div>
          )}
        </div>
        {/* Add to Lab — badge popping out top-left, visible on hover or when active */}
        <button
          ref={labBtnRef}
          onClick={(e) => {
            e.stopPropagation();
            const wasInLab = comparisonSet.has(ingredient.id);
            if (wasInLab) {
              removeFromComparison(ingredient.id);
            } else {
              addToComparison(ingredient.id);
            }
            if (!labBtnRef.current) return;
            // Micro-interaction: pop + spin on add, shrink + shake on remove
            if (!wasInLab) {
              gsap.fromTo(labBtnRef.current,
                { scale: 1, rotation: 0 },
                { scale: 1.4, rotation: 360, duration: 0.35, ease: 'back.out(3)', onComplete: () => {
                  gsap.to(labBtnRef.current!, { scale: 1, duration: 0.2, ease: 'power2.out' });
                }},
              );
            } else {
              gsap.fromTo(labBtnRef.current,
                { x: 0, scale: 1 },
                { x: -3, scale: 0.8, duration: 0.08, ease: 'power2.in', onComplete: () => {
                  gsap.to(labBtnRef.current!, { x: 3, duration: 0.08, ease: 'power2.inOut', onComplete: () => {
                    gsap.to(labBtnRef.current!, { x: 0, scale: 0, duration: 0.15, ease: 'power2.in', onComplete: () => {
                      // Clear GSAP inline styles so Tailwind classes take over again
                      gsap.set(labBtnRef.current!, { clearProps: 'all' });
                    }});
                  }});
                }},
              );
            }
          }}
          className={`group/lab absolute -top-2 -left-2 w-7 h-7 rounded-full flex items-center justify-center shadow-lg border-2 border-[var(--bg)] transition-all duration-200 z-10 ${
            inLab
              ? 'bg-emerald-500 text-white scale-100 hover:bg-emerald-600'
              : 'bg-[var(--fg)] text-white scale-0 group-hover/card:scale-100 hover:bg-emerald-500'
          }`}
        >
          <FlaskConical size={13} />
          {/* Tooltip */}
          <span className="pointer-events-none absolute left-full ml-2 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-[var(--fg)] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/lab:opacity-100 z-50">
            {inLab ? 'Remove from Flavor Lab' : 'Add to Flavor Lab'}
            <span className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-[var(--fg)]" />
          </span>
        </button>
        {/* Compare button — below lab badge */}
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
        <div className="text-sm font-semibold text-[var(--fg)] truncate pr-24">
          {ingredient.name}
        </div>

        {/* Overlap score bar */}
        <div className="mt-1 h-1 w-full bg-[var(--border-light)] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.round(pairing.overlapScore * 100)}%`,
              backgroundColor: barColor,
              opacity: 0.6,
            }}
          />
        </div>

        {/* Shared compounds */}
        <div className="mt-1 text-[11px] text-[var(--fg-muted)]">
          {sharedCompounds.length} shared compounds
        </div>
      </div>
    </div>
  );
}
