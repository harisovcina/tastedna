import { useRef, useState } from 'react';
import { Sparkles, Repeat2, TrendingUp } from 'lucide-react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { PairingDetail, PairingTag } from '../../hooks/useIngredientDetails';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import type { Ingredient } from '../../types/flavor';
import { getIngredientImageUrl } from '../../utils/ingredientImage';

const TAG_STYLES: Record<PairingTag, { bg: string; text: string; label: string; icon?: typeof Sparkles }> = {
  classic:     { bg: 'bg-amber-100',  text: 'text-amber-700',  label: 'Classic' },
  popular:     { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Popular', icon: TrendingUp },
  surprising:  { bg: 'bg-violet-100', text: 'text-violet-700', label: 'Surprising', icon: Sparkles },
  substitute:  { bg: 'bg-sky-100',    text: 'text-sky-700',    label: 'Substitute', icon: Repeat2 },
};

gsap.registerPlugin(useGSAP);

interface Props {
  classic: PairingDetail[];
  discover: PairingDetail[];
  ingredient: Ingredient;
  onNavigate?: (id: string) => void;
}

function MiniVenn({ colorA, colorB }: { colorA: string; colorB: string }) {
  return (
    <svg width="28" height="20" viewBox="0 0 28 20" className="shrink-0">
      <circle cx="10" cy="10" r="8" fill={colorA} opacity={0.5} />
      <circle cx="18" cy="10" r="8" fill={colorB} opacity={0.5} />
    </svg>
  );
}

function PairingRow({
  detail,
  selfColor,
  onNavigate,
}: {
  detail: PairingDetail;
  selfColor: string;
  onNavigate?: (id: string) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [imgError, setImgError] = useState(false);

  const { ingredient, pairing, sharedCompounds } = detail;
  const imageUrl = getIngredientImageUrl(ingredient.name);
  const otherColor = groupColor(getFoodGroup(ingredient.category).groupId);
  const pct = Math.round(pairing.overlapScore * 100);

  const handleMouseEnter = () => {
    if (!rowRef.current) return;
    gsap.to(rowRef.current, { scale: 1.02, duration: 0.2, ease: 'power2.out' });
  };
  const handleMouseLeave = () => {
    if (!rowRef.current) return;
    gsap.to(rowRef.current, { scale: 1, duration: 0.2, ease: 'power2.out' });
  };

  return (
    <div
      ref={rowRef}
      data-stagger-item
      className={`flex items-center gap-3 p-2.5 bg-[var(--bg)] border border-[var(--border-light)] rounded-lg hover:border-[var(--border)] transition-colors ${onNavigate ? 'cursor-pointer' : ''}`}
      onClick={onNavigate ? () => onNavigate(ingredient.id) : undefined}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Image */}
      <div className="w-10 h-10 overflow-hidden shrink-0 rounded-md border border-[var(--border-light)]">
        {!imgError ? (
          <img
            src={imageUrl}
            alt={ingredient.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-sm font-bold bg-[#f3f4f6] text-[#1a1a1a]">
            {ingredient.name[0]?.toUpperCase()}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-[var(--fg)] truncate">
          {ingredient.name}
        </div>
        <div className="mt-1 h-1 w-full bg-[var(--border-light)] rounded-full overflow-hidden">
          <div
            data-animate-bar
            className="h-full rounded-full"
            style={{ width: `${pct}%`, backgroundColor: '#e5e7eb' }}
          />
        </div>
        <div className="mt-1 text-[11px] text-[var(--fg-muted)]">
          {sharedCompounds.length} shared compounds
        </div>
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

      {/* Score + Venn */}
      <div className="flex items-center gap-2 shrink-0">
        <span
          className="text-sm font-bold text-[var(--fg)] tabular-nums"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          {pct}%
        </span>
        <MiniVenn colorA={selfColor} colorB={otherColor} />
      </div>
    </div>
  );
}

export function PairingNetwork({ classic, discover, ingredient, onNavigate }: Props) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const selfColor = groupColor(getFoodGroup(ingredient.category).groupId);

  const topClassic = classic.slice(0, 20);
  const discoverHarmonies = discover.filter((d) => d.mode === 'harmony').slice(0, 10);
  const discoverContrasts = discover.filter((d) => d.mode === 'contrast').slice(0, 10);

  return (
    <div ref={sectionRef} data-reveal-section className="px-8 py-6">
      <h3 data-section-header className="text-lg font-bold text-[var(--fg)] mb-1">
        Pairing Network
      </h3>
      <p data-section-header className="text-sm text-[var(--fg-muted)] mb-6">
        Top pairings by culinary tradition and compound overlap
      </p>

      <div className="grid grid-cols-2 gap-6">
        {/* Classic */}
        <div>
          <div className="text-[11px] font-bold tracking-[0.2em] text-[var(--fg)] uppercase mb-3">
            Classic
          </div>
          <div className="space-y-2">
            {topClassic.map((d) => (
              <PairingRow key={d.ingredient.id} detail={d} selfColor={selfColor} onNavigate={onNavigate} />
            ))}
            {topClassic.length === 0 && (
              <div className="text-center py-6 text-[var(--fg-dim)] text-sm">
                No classic pairings found
              </div>
            )}
          </div>
        </div>

        {/* Discover — split into Harmonies + Contrasts */}
        <div>
          {/* Harmonies subsection */}
          {discoverHarmonies.length > 0 && (
            <div className="mb-4">
              <div className="flex items-center gap-1.5 mb-3">
                <div className="w-[3px] h-3.5 rounded-full bg-amber-400" />
                <div className="text-[11px] font-bold tracking-[0.2em] text-[var(--fg)] uppercase">
                  Harmonies
                </div>
                <span className="text-[11px] text-[var(--fg-dim)] ml-auto tabular-nums">{discoverHarmonies.length}</span>
              </div>
              <div className="space-y-2">
                {discoverHarmonies.map((d) => (
                  <PairingRow key={d.ingredient.id} detail={d} selfColor={selfColor} onNavigate={onNavigate} />
                ))}
              </div>
            </div>
          )}

          {/* Contrasts subsection */}
          {discoverContrasts.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <div className="w-[3px] h-3.5 rounded-full bg-indigo-400" />
                <div className="text-[11px] font-bold tracking-[0.2em] text-[var(--fg)] uppercase">
                  Contrasts
                </div>
                <span className="text-[11px] text-[var(--fg-dim)] ml-auto tabular-nums">{discoverContrasts.length}</span>
              </div>
              <div className="space-y-2">
                {discoverContrasts.map((d) => (
                  <PairingRow key={d.ingredient.id} detail={d} selfColor={selfColor} onNavigate={onNavigate} />
                ))}
              </div>
            </div>
          )}

          {discoverHarmonies.length === 0 && discoverContrasts.length === 0 && (
            <div className="text-center py-6 text-[var(--fg-dim)] text-sm">
              No discover pairings found
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
