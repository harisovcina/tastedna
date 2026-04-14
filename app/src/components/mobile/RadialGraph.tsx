import { useRef, useMemo, useState } from 'react';
import { ArrowLeft, X, GitCompareArrows, ChevronRight, Check } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { getFlavorColor } from '../../utils/flavorColors';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { pairingMatchesMode } from '../../utils/filterHelpers';
import type { Ingredient, PairingIndexEntry, Compound } from '../../types/flavor';

interface Props {
  ingredientId: string;
  onSelectIngredient: (id: string) => void;
  onBack: () => void;
  onClose: () => void;
  onOpenDetail: (id: string) => void;
}

interface FlavorSlice {
  name: string;
  pct: number;
  color: string;
}

// ── Pairing card ──

function PairingCard({
  pairing,
  centerId,
  ingredientMap,
  sortMode,
  maxRecipeCount = 1,
  onClick,
}: {
  pairing: PairingIndexEntry;
  centerId: string;
  ingredientMap: Map<string, Ingredient>;
  maxRecipeCount?: number;
  sortMode: 'chefs' | 'science';
  onClick: (id: string) => void;
}) {
  const otherId = pairing.a === centerId ? pairing.b : pairing.a;
  const other = ingredientMap.get(otherId);
  const [imgError, setImgError] = useState(false);

  if (!other) return null;

  const color = groupColor(getFoodGroup(other.category).groupId);
  const imageUrl = getIngredientImageUrl(other.name);
  const scorePct = Math.round(pairing.s * 100);
  const recipeCount = pairing.rc ?? 0;
  const hasRecipeData = recipeCount > 0;
  const hasStrongRecipe = recipeCount >= 1000;
  const hasStrongScience = scorePct >= 30;

  const isChefs = sortMode === 'chefs';
  const crossConfirmed = isChefs ? hasStrongScience : hasStrongRecipe;

  const barWidth = isChefs
    ? (maxRecipeCount > 0 ? (recipeCount / maxRecipeCount) * 100 : 0)
    : scorePct;

  const noData = isChefs && !hasRecipeData;

  // Derive tags from raw pairing data (mirrors desktop useIngredientDetails logic)
  const isClassic = pairing.t != null && pairing.t >= 0.7;
  const isCrowdFav = hasStrongRecipe && !isClassic;
  const isSurprising = scorePct >= 40 && !isClassic && (pairing.r ?? 0) < 0.2;

  return (
    <button
      onClick={() => onClick(otherId)}
      className={`w-full flex items-center gap-3 p-3 bg-white border border-[var(--border-light)] rounded-xl text-left active:scale-[0.98] transition-all ${
        noData ? 'opacity-45' : ''
      }`}
      data-pairing-card
    >
      {/* Circular image */}
      <div
        className="w-11 h-11 rounded-full overflow-hidden shrink-0 border-2"
        style={{ borderColor: color }}
      >
        {!imgError ? (
          <img
            src={imageUrl}
            alt={other.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
            loading="lazy"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-sm font-bold"
            style={{ color, backgroundColor: color + '10' }}
          >
            {other.name[0]?.toUpperCase()}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        {/* Name + tag badges */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[14px] font-bold text-[var(--fg)] truncate">{other.name}</span>
          <div className="flex items-center gap-1 shrink-0">
            {isClassic && (
              <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-amber-50 text-amber-700 border border-amber-200/60">
                Classic
              </span>
            )}
            {isCrowdFav && (
              <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-rose-50 text-rose-700 border border-rose-200/60">
                Crowd Fav
              </span>
            )}
            {isSurprising && (
              <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-violet-50 text-violet-700 border border-violet-200/60">
                Surprising
              </span>
            )}
          </div>
        </div>

        {/* Bar */}
        <div className="h-1.5 rounded-full bg-[var(--border-light)] mt-1.5 overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${Math.max(barWidth, 2)}%`, backgroundColor: color }}
          />
        </div>

        {/* Context line + cross-confirmation */}
        <div className="flex items-center gap-1 mt-1 text-[11px] font-normal text-[var(--fg-dim)]">
          <span>
            {isChefs
              ? (hasRecipeData ? `In ${recipeCount.toLocaleString()} recipes` : 'No recipe data')
              : `${pairing.n} shared compounds`}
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
      </div>

      <ChevronRight size={14} className="text-[var(--fg-dim)] shrink-0" />
    </button>
  );
}

// ── Main component ──

export function RadialGraph({ ingredientId, onSelectIngredient, onBack, onClose, onOpenDetail }: Props) {
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const compoundMap = useFlavorStore((s) => s.compoundMap);
  const pairingLookup = useFlavorStore((s) => s.pairingLookup);
  const activeFilters = useFlavorStore((s) => s.activeFilters);
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const removeFromComparison = useFlavorStore((s) => s.removeFromComparison);

  const [imgError, setImgError] = useState(false);
  const [sortMode, setSortMode] = useState<'chefs' | 'science'>('chefs');


  const center = ingredientMap.get(ingredientId);

  // Reset image error when ingredient changes
  const prevIdRef = useRef(ingredientId);
  if (prevIdRef.current !== ingredientId) {
    prevIdRef.current = ingredientId;
    setImgError(false);
  }

  // ── Derived data ──

  const connections = useMemo(() => {
    if (!center) return [];
    const ps = pairingLookup.get(ingredientId) || [];
    return ps
      .filter((p) => pairingMatchesMode(p, activeFilters))
      .map((p) => {
        const otherId = p.a === ingredientId ? p.b : p.a;
        const other = ingredientMap.get(otherId);
        if (!other) return null;
        return { ingredient: other, pairing: p };
      })
      .filter((x): x is { ingredient: Ingredient; pairing: PairingIndexEntry } => x !== null)
      .sort((a, b) => {
        if (sortMode === 'chefs') {
          return (b.pairing.rc ?? 0) - (a.pairing.rc ?? 0);
        }
        return b.pairing.s - a.pairing.s;
      })
      .slice(0, 30);
  }, [center, ingredientId, pairingLookup, ingredientMap, activeFilters, sortMode]);

  const compounds: Compound[] = useMemo(() => {
    if (!center) return [];
    const result: Compound[] = [];
    for (const cid of center.compoundIds) {
      const c = compoundMap.get(cid);
      if (c) result.push(c);
    }
    return result;
  }, [center, compoundMap]);

  // Flavor distribution for donut chart
  const flavorSlices: FlavorSlice[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of compounds) {
      for (const fp of c.flavorProfile) {
        const lower = fp.toLowerCase();
        counts.set(lower, (counts.get(lower) || 0) + 1);
      }
    }
    const total = [...counts.values()].reduce((s, c) => s + c, 0) || 1;
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, count]) => ({
        name,
        pct: count / total,
        color: getFlavorColor(name),
      }));
  }, [compounds]);

  if (!center) return null;

  const color = groupColor(getFoodGroup(center.category).groupId);
  const imageUrl = getIngredientImageUrl(center.name);
  const inLab = comparisonSet.has(ingredientId);

  return (
    <div className="h-full overflow-y-auto bg-[var(--bg)] hide-scrollbar">
      {/* ── Hero ── */}
      <div className="relative h-64 overflow-hidden">
        {/* Image — blurred + scaled up to hide low quality */}
        {!imgError ? (
          <img
            src={imageUrl}
            alt={center.name}
            className="absolute inset-0 w-full h-full object-cover scale-110"
            onError={() => setImgError(true)}
          />
        ) : null}

        {/* Color base layer (always visible — shows when no image or through the blend) */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(145deg, ${color}90 0%, ${color}50 40%, #0a0a0f 100%)`,
            mixBlendMode: imgError ? 'normal' : 'multiply',
          }}
        />

        {/* Heavy dark overlay — cinematic gradient */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(to bottom,
              rgba(10,10,15,0.45) 0%,
              rgba(10,10,15,0.35) 30%,
              rgba(10,10,15,0.55) 55%,
              rgba(10,10,15,0.82) 78%,
              rgba(10,10,15,0.95) 100%
            )`,
          }}
        />

        {/* Subtle noise texture feel via radial highlight */}
        <div
          className="absolute inset-0 opacity-30"
          style={{
            background: `radial-gradient(ellipse at 30% 20%, ${color}40 0%, transparent 60%)`,
          }}
        />

        {/* Navigation */}
        <div className="absolute top-4 left-5 right-5 flex items-center justify-between">
          <button
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-white/10 backdrop-blur-md border border-white/10 flex items-center justify-center active:scale-90 transition-transform"
          >
            <ArrowLeft size={18} className="text-white" />
          </button>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 backdrop-blur-md border border-white/10 flex items-center justify-center active:scale-90 transition-transform"
          >
            <X size={18} className="text-white" />
          </button>
        </div>

        {/* Food group color accent line */}
        <div className="absolute bottom-0 left-0 right-0 h-[3px]" style={{ backgroundColor: color }} />

        {/* Hero text */}
        <div className="absolute bottom-0 left-0 right-0 px-6 pb-6">
          <div className="flex items-center gap-2 mb-2" data-hero-text>
            <span
              className="w-2 h-2 rounded-full ring-2 ring-white/20"
              style={{ backgroundColor: color }}
            />
            <span className="text-[11px] font-bold text-white/60 tracking-widest uppercase">
              {center.category}
            </span>
          </div>
          <h1
            className="font-extrabold text-white tracking-tight leading-none"
            style={{ fontSize: center.name.length > 14 ? '28px' : '36px' }}
            data-hero-text
          >
            {center.name}
          </h1>
          <div className="flex items-center gap-2.5 mt-3 text-[13px] font-medium text-white/50" data-hero-text>
            <span>{connections.length} pairings</span>
            <span className="text-white/20">&middot;</span>
            <span>{compounds.length} compounds</span>
          </div>
        </div>
      </div>

      {/* ── Flavor DNA ── */}
      <div className="px-5 pt-5 pb-4" data-section>
        <div className="text-[11px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-3">
          Flavor Profile
        </div>
        {compounds.length < 5 ? (
          /* ── Dark "decoding" card with line illustration ── */
          <div className="rounded-2xl overflow-hidden bg-white border border-[var(--border-light)]">
            {/* Illustration */}
            <div className="flex justify-center pt-6 pb-2">
              <svg width="150" height="150" viewBox="0 0 160 160" fill="none">
                {/* Outer ring — dashed */}
                <circle cx="80" cy="80" r="65" stroke={color} strokeWidth="0.8" strokeDasharray="5 4" opacity="0.2" />
                {/* Middle ring — dashed lighter */}
                <circle cx="80" cy="80" r="45" stroke={color} strokeWidth="0.6" strokeDasharray="3 3" opacity="0.12" />

                {/* Arc segments — some solid (decoded), some dashed (missing) */}
                <path d="M80 15 A65 65 0 0 1 138 52" stroke={color} strokeWidth="2.5" fill="none" opacity="0.7" strokeLinecap="round" />
                <path d="M138 52 A65 65 0 0 1 128 125" stroke={color} strokeWidth="1" strokeDasharray="4 5" fill="none" opacity="0.15" />
                <path d="M128 125 A65 65 0 0 1 55 142" stroke={color} strokeWidth="2" fill="none" opacity="0.5" strokeLinecap="round" />
                <path d="M55 142 A65 65 0 0 1 18 72" stroke={color} strokeWidth="1" strokeDasharray="4 5" fill="none" opacity="0.12" />
                <path d="M18 72 A65 65 0 0 1 80 15" stroke={color} strokeWidth="1.5" fill="none" opacity="0.35" strokeLinecap="round" />

                {/* Center circle — breathing pulse */}
                <circle cx="80" cy="80" r="20" stroke={color} strokeWidth="1" fill={color} fillOpacity="0.06" opacity="0.4" />
                <circle cx="80" cy="80" r="20" stroke={color} strokeWidth="0.5" fill="none" style={{ animation: 'flavor-ping 3s ease-in-out infinite', transformOrigin: '80px 80px' }} />

                {/* Nodes on arcs */}
                <circle cx="80" cy="15" r="3.5" fill={color} opacity="0.8" />
                <circle cx="138" cy="52" r="2.5" fill={color} opacity="0.35" />
                <circle cx="128" cy="125" r="2" fill={color} opacity="0.2" />
                <circle cx="55" cy="142" r="3" fill={color} opacity="0.6" />
                <circle cx="18" cy="72" r="2" fill={color} opacity="0.15" />

                {/* Connection lines from center */}
                <line x1="80" y1="80" x2="80" y2="19" stroke={color} strokeWidth="0.8" opacity="0.5" />
                <line x1="80" y1="80" x2="135" y2="54" stroke={color} strokeWidth="0.5" strokeDasharray="3 4" opacity="0.12" />
                <line x1="80" y1="80" x2="57" y2="139" stroke={color} strokeWidth="0.7" opacity="0.35" />
                <line x1="80" y1="80" x2="21" y2="73" stroke={color} strokeWidth="0.5" strokeDasharray="3 4" opacity="0.1" />

                {/* Center dot */}
                <circle cx="80" cy="80" r="4" fill={color} opacity="0.6" />

                {/* Scan line — rotates continuously */}
                <line
                  x1="80" y1="80" x2="80" y2="12"
                  stroke={color} strokeWidth="1" opacity="0.5" strokeLinecap="round"
                  style={{ animation: 'flavor-scan 8s linear infinite', transformOrigin: '80px 80px' }}
                />
                {/* Scan line glow */}
                <line
                  x1="80" y1="80" x2="80" y2="18"
                  stroke={color} strokeWidth="4" opacity="0.08" strokeLinecap="round"
                  style={{ animation: 'flavor-scan 8s linear infinite', transformOrigin: '80px 80px' }}
                />
              </svg>
            </div>

            {/* Text content */}
            <div className="px-6 pb-6 text-center">
              {/* Badge */}
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-widest uppercase mb-3"
                style={{ backgroundColor: color + '18', color }}
              >
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: color }} />
                Decoding
              </span>

              <p className="text-[16px] font-bold text-[var(--fg)] leading-snug">
                {compounds.length === 0
                  ? 'Flavor DNA not yet sequenced'
                  : `${compounds.length} of ~30 compounds decoded`}
              </p>
              <p className="text-[12px] text-[var(--fg-muted)] mt-2 leading-relaxed max-w-[260px] mx-auto">
                Flavor science is still catching up. Pairings below are early signals — experiments worth trying.
              </p>

              {/* Progress bar */}
              <div className="mt-5 max-w-[200px] mx-auto">
                <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: color + '15' }}>
                  <div
                    className="h-full rounded-full animate-pulse"
                    style={{
                      width: `${Math.max(compounds.length * 12, 4)}%`,
                      background: `linear-gradient(90deg, ${color}, ${color}80)`,
                    }}
                  />
                </div>
              </div>

              {/* Early readings */}
              {flavorSlices.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2 mt-4">
                  {flavorSlices.map((f) => (
                    <span
                      key={f.name}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                      style={{ backgroundColor: f.color + '15', color: f.color }}
                      data-flavor-tag
                    >
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: f.color }} />
                      {f.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Normal flavor bar */
          <>
            <div className="h-3 flex rounded-full overflow-hidden">
              {flavorSlices.map((f) => (
                <div
                  key={f.name}
                  className="h-full"
                  data-flavor-tag
                  style={{
                    width: `${Math.max(f.pct * 100, 4)}%`,
                    backgroundColor: f.color,
                  }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2.5">
              {flavorSlices.map((f) => (
                <span
                  key={f.name}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--fg-muted)]"
                  data-flavor-tag
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: f.color }} />
                  {f.name}
                  <span className="text-[11px] text-[var(--fg-dim)]">{Math.round(f.pct * 100)}%</span>
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ── Action bar ── */}
      <div className="px-5 pb-4" data-section>
        <button
          onClick={() => (inLab ? removeFromComparison(ingredientId) : addToComparison(ingredientId))}
          className={`flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border font-semibold text-[13px] active:scale-[0.98] transition-all ${
            inLab
              ? 'bg-[var(--fg)] text-white border-[var(--fg)]'
              : 'bg-white border-[var(--border)] text-[var(--fg)]'
          }`}
        >
          <GitCompareArrows size={15} className={inLab ? 'text-white' : 'text-[var(--fg-muted)]'} />
          {inLab ? 'In Flavor Lab' : 'Add to Flavor Lab'}
        </button>
      </div>

      {/* ── Divider ── */}
      <div className="h-px bg-[var(--border-light)] mx-5" />

      {/* ── Pairings section ── */}
      <div className="px-5 pt-5 pb-4" data-section>
        {/* Sort toggle */}
        <div className="flex items-center justify-between mb-3">
          <div className="text-[11px] font-bold tracking-wider text-[var(--fg-dim)] uppercase">
            Pairings
          </div>
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--hover-bg)]">
            <button
              onClick={() => setSortMode('chefs')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                sortMode === 'chefs'
                  ? 'bg-white text-[var(--fg)] shadow-sm'
                  : 'text-[var(--fg-dim)]'
              }`}
            >
              Chefs say
            </button>
            <button
              onClick={() => setSortMode('science')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                sortMode === 'science'
                  ? 'bg-white text-[var(--fg)] shadow-sm'
                  : 'text-[var(--fg-dim)]'
              }`}
            >
              Science says
            </button>
          </div>
        </div>
        <div className="space-y-2">
          {(() => {
            const maxRc = connections.reduce((max, c) => Math.max(max, c.pairing.rc ?? 0), 0);
            return connections.map((conn) => (
              <PairingCard
                key={conn.ingredient.id}
                pairing={conn.pairing}
                centerId={ingredientId}
                ingredientMap={ingredientMap}
                sortMode={sortMode}
                maxRecipeCount={maxRc}
                onClick={onSelectIngredient}
              />
            ));
          })()}
        </div>
      </div>

      {/* ── Compounds section ── */}
      {compounds.length > 0 && (
        <div className="px-5 pt-2 pb-8" data-section>
          <div className="h-px bg-[var(--border-light)] mb-5" />
          <div className="text-[11px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-3">
            Key Compounds
          </div>
          <div className="space-y-2.5">
            {compounds.slice(0, 10).map((c) => (
              <div key={c.id} className="flex items-start gap-2">
                <span className="text-[12px] font-semibold text-[var(--fg)] shrink-0 mt-0.5">
                  {c.name}
                </span>
                <div className="flex flex-wrap gap-1">
                  {c.flavorProfile.slice(0, 3).map((fp) => {
                    const fpColor = getFlavorColor(fp);
                    return (
                      <span
                        key={fp}
                        className="px-1.5 py-0.5 rounded text-[11px] font-medium"
                        style={{
                          backgroundColor: fpColor + '18',
                          color: fpColor,
                        }}
                      >
                        {fp}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom safe area spacer */}
      <div className="h-24" />
    </div>
  );
}
