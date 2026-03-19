import { useRef, useState } from 'react';
import { Sparkles, Repeat2, TrendingUp, FlaskConical } from 'lucide-react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { PairingDetail, PairingTag } from '../../hooks/useIngredientDetails';
import { useFlavorStore } from '../../store/flavorStore';
import { getIngredientImageUrl } from '../../utils/ingredientImage';

const TAG_STYLES: Record<PairingTag, { bg: string; text: string; label: string; icon?: typeof Sparkles }> = {
  classic:     { bg: 'bg-amber-100',  text: 'text-amber-700',  label: 'Classic' },
  popular:     { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Popular', icon: TrendingUp },
  surprising:  { bg: 'bg-violet-100', text: 'text-violet-700', label: 'Surprising', icon: Sparkles },
  substitute:  { bg: 'bg-sky-100',    text: 'text-sky-700',    label: 'Substitute', icon: Repeat2 },
};

gsap.registerPlugin(useGSAP);

interface Props {
  detail: PairingDetail;
  index: number;
}

export function PairingCard({ detail, index }: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const [imgError, setImgError] = useState(false);

  const { ingredient, pairing, sharedCompounds, mode } = detail;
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
      className="flex items-center gap-3 p-2.5 bg-[var(--bg)] border border-[var(--border-light)] hover:border-[var(--border)] rounded-lg cursor-pointer transition-colors"
      style={accentColor ? { borderLeftColor: accentColor, borderLeftWidth: '2.5px' } : undefined}
      onClick={() => selectIngredient(ingredient.id)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectIngredient(ingredient.id); } }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Image */}
      <div className="w-[50px] h-[50px] overflow-hidden shrink-0 border border-[var(--border-light)] rounded-md">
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

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-[var(--fg)] truncate">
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

      {/* Add to Lab */}
      <div className="relative group/lab shrink-0">
        <button
          onClick={(e) => { e.stopPropagation(); addToComparison(ingredient.id); }}
          className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
            comparisonSet.has(ingredient.id)
              ? 'bg-emerald-100 text-emerald-600'
              : 'text-[var(--fg-dim)] hover:bg-[var(--hover-bg)] hover:text-[var(--fg)]'
          }`}
        >
          <FlaskConical size={13} />
        </button>
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-md bg-[var(--fg)] text-white text-[11px] font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover/lab:opacity-100 transition-opacity z-50 shadow-lg">
          {comparisonSet.has(ingredient.id) ? 'In Flavor Lab' : 'Add to Flavor Lab'}
        </span>
      </div>

      {/* Tags */}
      {detail.tags.length > 0 && (
        <div className="flex flex-col gap-1 shrink-0">
          {detail.tags.map((tag) => {
            const s = TAG_STYLES[tag];
            const Icon = s.icon;
            return (
              <span key={tag} className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-semibold rounded ${s.bg} ${s.text}`}>
                {Icon && <Icon size={8} />}
                {s.label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
