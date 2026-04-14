import { useRef, useState, useMemo } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ChevronDown, Sparkles, TrendingUp, Users, Repeat2, ArrowRight } from 'lucide-react';
import type { Ingredient, Compound, PairingIndexEntry } from '../../types/flavor';
import type { PairingDetail, PairingTag } from '../../hooks/useIngredientDetails';
import { useFlavorStore } from '../../store/flavorStore';
import { getFlavorColor } from '../../utils/flavorColors';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';

gsap.registerPlugin(useGSAP);

/* ────────────────────────────── Types ────────────────────────────── */

interface Props {
  ingredient: Ingredient;
  pairings: PairingDetail[];
  onNavigate: (id: string) => void;
}

type SortKey = 'culinary' | 'overlap' | 'popular' | 'surprising';
type FilterTag = 'all' | 'classic' | 'crowd-favorite' | 'surprising';

/* ────────────────────────────── Helpers ────────────────────────────── */

/** Tag display config: label, dot color, bg/border tailwind classes */
const TAG_STYLE: Record<PairingTag, { label: string; dot: string; bg: string; text: string; border: string }> = {
  classic:          { label: 'Classic',        dot: 'bg-amber-400',  bg: 'bg-amber-50',  text: 'text-amber-700',  border: 'border-amber-200' },
  'crowd-favorite': { label: 'Crowd Fav',     dot: 'bg-rose-400',   bg: 'bg-rose-50',   text: 'text-rose-700',   border: 'border-rose-200' },
  surprising:       { label: 'Surprising',     dot: 'bg-violet-400', bg: 'bg-violet-50', text: 'text-violet-700', border: 'border-violet-200' },
  popular:          { label: 'Popular',        dot: 'bg-emerald-400',bg: 'bg-emerald-50',text: 'text-emerald-700',border: 'border-emerald-200' },
  substitute:       { label: 'Substitute',     dot: 'bg-sky-400',    bg: 'bg-sky-50',    text: 'text-sky-700',    border: 'border-sky-200' },
};

/** Compute Jaccard similarity between two compound-id arrays */
function jaccard(a: string[], b: string[]): number {
  const setB = new Set(b);
  let shared = 0;
  for (const id of a) {
    if (setB.has(id)) shared++;
  }
  const union = new Set([...a, ...b]).size;
  return union > 0 ? shared / union : 0;
}

/* ────────────────────────────── Component ────────────────────────────── */

export function ConnectionsTab({ ingredient, pairings, onNavigate }: Props) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const statsRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const clusterRef = useRef<HTMLDivElement>(null);

  const [sortBy, setSortBy] = useState<SortKey>('culinary');
  const [filterTag, setFilterTag] = useState<FilterTag>('all');
  const [visibleCount, setVisibleCount] = useState(20);
  const [sortOpen, setSortOpen] = useState(false);

  const ingredients = useFlavorStore((s) => s.ingredients);

  /* ── Overview stats ── */

  const stats = useMemo(() => {
    const total = pairings.length;
    const harmony = pairings.filter((p) => p.mode === 'harmony').length;
    const contrast = pairings.filter((p) => p.mode === 'contrast').length;
    const crowdFav = pairings.filter((p) => p.tags.includes('crowd-favorite')).length;
    const classic = pairings.filter((p) => p.tags.includes('classic')).length;
    const avgScore = total > 0
      ? pairings.reduce((sum, p) => sum + p.culinaryScore, 0) / total
      : 0;
    return { total, harmony, contrast, crowdFav, classic, avgScore };
  }, [pairings]);

  /* ── Filter counts ── */

  const filterCounts = useMemo(() => ({
    all: pairings.length,
    classic: pairings.filter((p) => p.tags.includes('classic')).length,
    'crowd-favorite': pairings.filter((p) => p.tags.includes('crowd-favorite')).length,
    surprising: pairings.filter((p) => p.tags.includes('surprising')).length,
  }), [pairings]);

  /* ── Filtered + sorted pairings ── */

  const sortedPairings = useMemo(() => {
    let list = [...pairings];

    // Apply tag filter
    if (filterTag !== 'all') {
      list = list.filter((p) => p.tags.includes(filterTag as PairingTag));
    }

    // Sort
    switch (sortBy) {
      case 'culinary':
        list.sort((a, b) => b.culinaryScore - a.culinaryScore);
        break;
      case 'overlap':
        list.sort((a, b) => b.pairing.overlapScore - a.pairing.overlapScore);
        break;
      case 'popular':
        list.sort((a, b) => (b.pairing.recipeCount ?? 0) - (a.pairing.recipeCount ?? 0));
        break;
      case 'surprising':
        // High compound overlap x low recipe evidence = most surprising
        list.sort((a, b) => {
          const scoreA = a.pairing.overlapScore * (1 - (a.pairing.recipeCooccurrence ?? 0));
          const scoreB = b.pairing.overlapScore * (1 - (b.pairing.recipeCooccurrence ?? 0));
          return scoreB - scoreA;
        });
        break;
    }

    return list;
  }, [pairings, filterTag, sortBy]);

  const visiblePairings = sortedPairings.slice(0, visibleCount);
  const maxCulinary = pairings.length > 0
    ? Math.max(...pairings.map((p) => p.culinaryScore))
    : 1;

  /* ── Cluster neighbors ── */

  const clusterNeighbors = useMemo(() => {
    const sameCluster = ingredients.filter(
      (i) => i.clusterId === ingredient.clusterId && i.id !== ingredient.id,
    );

    const scored = sameCluster.map((other) => ({
      ingredient: other,
      overlap: jaccard(ingredient.compoundIds, other.compoundIds),
    }));

    scored.sort((a, b) => b.overlap - a.overlap);
    return scored.slice(0, 12);
  }, [ingredient, ingredients]);

  /* ── Sort dropdown labels ── */

  const SORT_OPTIONS: { key: SortKey; label: string }[] = [
    { key: 'culinary', label: 'Best Match' },
    { key: 'overlap', label: 'Compound Overlap' },
    { key: 'popular', label: 'Most Popular' },
    { key: 'surprising', label: 'Most Surprising' },
  ];

  const currentSortLabel = SORT_OPTIONS.find((o) => o.key === sortBy)?.label ?? 'Best Match';

  /* ────────────────── GSAP Animations ────────────────── */

  // Stats: count-up from 0
  useGSAP(() => {
    if (!statsRef.current) return;
    const counters = statsRef.current.querySelectorAll('[data-stat-value]');
    counters.forEach((el) => {
      const target = parseFloat(el.getAttribute('data-stat-value') ?? '0');
      const isPercent = el.getAttribute('data-stat-percent') === 'true';
      const obj = { val: 0 };
      gsap.to(obj, {
        val: target,
        duration: 1,
        ease: 'power2.out',
        onUpdate: () => {
          el.textContent = isPercent
            ? `${Math.round(obj.val)}%`
            : String(Math.round(obj.val));
        },
      });
    });
  }, { scope: statsRef, dependencies: [stats] });

  // Pairing rows: stagger fade-in
  useGSAP(() => {
    if (!listRef.current) return;
    const rows = listRef.current.querySelectorAll('[data-pairing-row]');
    gsap.from(rows, {
      y: 16,
      opacity: 0,
      duration: 0.4,
      stagger: 0.04,
      ease: 'power3.out',
    });
  }, { scope: listRef, dependencies: [sortBy, filterTag, visibleCount] });

  // Cluster cards: horizontal slide-in
  useGSAP(() => {
    if (!clusterRef.current) return;
    const cards = clusterRef.current.querySelectorAll('[data-cluster-card]');
    gsap.from(cards, {
      x: 30,
      opacity: 0,
      duration: 0.5,
      stagger: 0.05,
      ease: 'power3.out',
    });
  }, { scope: clusterRef, dependencies: [clusterNeighbors] });

  /* ────────────────── Render ────────────────── */

  return (
    <div ref={sectionRef} className="space-y-8">
      {/* ── Section 1: Overview Stats ── */}
      <div ref={statsRef} className="px-8 pt-6">
        <div className="flex items-center gap-3 overflow-x-auto pb-1 -mx-1 px-1">
          {/* Total pairings */}
          <StatCard
            label="Total Pairings"
            value={stats.total}
          />

          {/* Harmony / Contrast */}
          <StatCard
            label="Harmony"
            value={stats.harmony}
            dotColor="bg-amber-400"
          />
          <StatCard
            label="Contrast"
            value={stats.contrast}
            dotColor="bg-indigo-400"
          />

          {/* Crowd Favorites */}
          <StatCard
            label="Crowd Fav"
            value={stats.crowdFav}
            dotColor="bg-rose-400"
          />

          {/* Classic */}
          <StatCard
            label="Classic"
            value={stats.classic}
            dotColor="bg-amber-400"
          />

          {/* Average Culinary Score */}
          <StatCard
            label="Avg Score"
            value={Math.round(stats.avgScore * 100)}
            isPercent
          />
        </div>
      </div>

      {/* ── Section 2: Top Pairings ── */}
      <div className="px-8">
        <h3 className="text-lg font-bold text-[var(--fg)] mb-1">
          Top Pairings
        </h3>
        <p className="text-sm text-[var(--fg-muted)] mb-4">
          What goes with {ingredient.name} and why
        </p>

        {/* Sort dropdown + filter pills */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          {/* Sort dropdown */}
          <div className="relative">
            <button
              onClick={() => setSortOpen(!sortOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium bg-[var(--bg)] border border-[var(--border-light)] rounded-lg text-[var(--fg)] hover:border-[var(--border)] transition-colors"
            >
              {currentSortLabel}
              <ChevronDown className="w-3 h-3 text-[var(--fg-muted)]" />
            </button>
            {sortOpen && (
              <div className="absolute top-full left-0 mt-1 z-20 min-w-[160px] bg-[var(--bg-panel)] border border-[var(--border-light)] rounded-xl shadow-lg overflow-hidden">
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => { setSortBy(opt.key); setSortOpen(false); setVisibleCount(20); }}
                    className={`block w-full text-left px-3 py-2 text-[11px] font-medium transition-colors ${
                      sortBy === opt.key
                        ? 'bg-[#374151] text-white'
                        : 'text-[var(--fg)] hover:bg-[var(--border-light)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="w-px h-5 bg-[var(--border-light)]" />

          {/* Filter pills */}
          {(Object.entries(filterCounts) as [FilterTag, number][]).map(([tag, count]) => {
            if (tag !== 'all' && count === 0) return null;
            const isActive = filterTag === tag;
            return (
              <button
                key={tag}
                onClick={() => { setFilterTag(tag); setVisibleCount(20); }}
                className={`px-3 py-1 text-[11px] font-medium rounded-full border transition-colors ${
                  isActive
                    ? 'bg-[#374151] text-white border-[#374151]'
                    : 'bg-[var(--bg)] text-[var(--fg-muted)] border-[var(--border-light)] hover:border-[var(--border)]'
                }`}
              >
                {tag === 'all' ? 'All' : tag === 'crowd-favorite' ? 'Crowd Fav' : tag.charAt(0).toUpperCase() + tag.slice(1)}
                <span className="ml-1 opacity-60">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Pairing rows */}
        <div ref={listRef} className="space-y-2">
          {visiblePairings.map((pd) => {
            const img = getIngredientImageUrl(pd.ingredient.name);
            const group = getFoodGroup(pd.ingredient.category);
            const barWidth = maxCulinary > 0
              ? (pd.culinaryScore / maxCulinary) * 100
              : 0;
            const barColor = pd.mode === 'harmony' ? '#f59e0b' : '#6366f1'; // amber : indigo

            return (
              <div
                key={pd.ingredient.id}
                data-pairing-row
                className="group flex items-center gap-3 p-3 bg-[var(--bg)] border border-[var(--border-light)] rounded-xl hover:border-[var(--border)] transition-colors cursor-pointer"
                onClick={() => onNavigate(pd.ingredient.id)}
              >
                {/* Thumbnail */}
                <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 bg-[var(--bg-panel)]">
                  <img
                    src={img}
                    alt={pd.ingredient.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </div>

                {/* Name + category */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--fg)] truncate">
                      {pd.ingredient.name}
                    </span>
                    <span className="text-[11px] text-[var(--fg-muted)] truncate hidden sm:inline">
                      {pd.ingredient.category}
                    </span>
                  </div>

                  {/* Score bar */}
                  <div className="mt-1.5 h-1 w-full max-w-[140px] bg-[var(--border-light)] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${barWidth}%`, backgroundColor: barColor }}
                    />
                  </div>
                </div>

                {/* Tags */}
                <div className="flex items-center gap-1 shrink-0">
                  {pd.tags.slice(0, 3).map((tag) => {
                    const style = TAG_STYLE[tag];
                    return (
                      <span
                        key={tag}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full border ${style.bg} ${style.text} ${style.border}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                        {style.label}
                      </span>
                    );
                  })}
                </div>

                {/* Recipe count badge */}
                {(pd.pairing.recipeCount ?? 0) > 0 && (
                  <span
                    className="text-[11px] text-[var(--fg-muted)] tabular-nums shrink-0"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    {pd.pairing.recipeCount} recipes
                  </span>
                )}

                {/* Arrow */}
                <ArrowRight className="w-4 h-4 text-[var(--fg-dim)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </div>
            );
          })}

          {sortedPairings.length === 0 && (
            <div className="text-center py-8 text-[var(--fg-dim)] text-sm border border-dashed border-[var(--border-light)] rounded-xl">
              No pairings match this filter
            </div>
          )}
        </div>

        {/* Show more */}
        {visibleCount < sortedPairings.length && (
          <button
            onClick={() => setVisibleCount((c) => c + 20)}
            className="w-full mt-4 py-2.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border-light)] hover:border-[var(--border)] rounded-xl transition-colors"
          >
            Show more ({sortedPairings.length - visibleCount} remaining)
          </button>
        )}
      </div>

      {/* ── Section 3: Flavor Family (Cluster) ── */}
      <div className="px-8 pb-6">
        <h3 className="text-lg font-bold text-[var(--fg)] mb-1">
          Flavor Family
        </h3>
        <p className="text-sm text-[var(--fg-muted)] mb-4">
          {ingredient.clusterLabel?.split('(')[0].trim() ?? 'Unknown cluster'}
        </p>

        {clusterNeighbors.length === 0 ? (
          <div className="text-center py-8 text-[var(--fg-dim)] text-sm border border-dashed border-[var(--border-light)] rounded-xl">
            No cluster neighbors found
          </div>
        ) : (
          <div
            ref={clusterRef}
            className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-thin"
          >
            {clusterNeighbors.map(({ ingredient: other, overlap }) => {
              const img = getIngredientImageUrl(other.name);
              const maxOverlap = clusterNeighbors[0]?.overlap ?? 1;
              const barPct = maxOverlap > 0 ? (overlap / maxOverlap) * 100 : 0;

              return (
                <div
                  key={other.id}
                  data-cluster-card
                  className="shrink-0 w-20 bg-[var(--bg)] border border-[var(--border-light)] rounded-xl p-2 hover:border-[var(--border)] transition-colors cursor-pointer"
                  onClick={() => onNavigate(other.id)}
                >
                  {/* Tiny image */}
                  <div className="w-10 h-10 mx-auto rounded-lg overflow-hidden bg-[var(--bg-panel)] mb-1.5">
                    <img
                      src={img}
                      alt={other.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>

                  {/* Name */}
                  <div
                    className="text-[11px] font-semibold text-[var(--fg)] text-center truncate"
                    title={other.name}
                  >
                    {other.name}
                  </div>

                  {/* Overlap bar */}
                  <div className="mt-1.5 h-1 w-full bg-[var(--border-light)] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${barPct}%`, backgroundColor: '#374151' }}
                    />
                  </div>

                  {/* Overlap % */}
                  <div
                    className="mt-1 text-[11px] text-center text-[var(--fg-muted)] tabular-nums"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    {Math.round(overlap * 100)}%
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ────────────────────────────── StatCard ────────────────────────────── */

interface StatCardProps {
  label: string;
  value: number;
  dotColor?: string;
  isPercent?: boolean;
}

function StatCard({ label, value, dotColor, isPercent }: StatCardProps) {
  return (
    <div className="shrink-0 flex flex-col items-center gap-1 px-4 py-3 bg-[var(--bg)] border border-[var(--border-light)] rounded-xl min-w-[90px]">
      <div className="flex items-center gap-1.5">
        {dotColor && <span className={`w-2 h-2 rounded-full ${dotColor}`} />}
        <span
          data-stat-value={value}
          data-stat-percent={isPercent ? 'true' : 'false'}
          className="text-lg font-bold text-[var(--fg)] tabular-nums"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          {isPercent ? `${value}%` : value}
        </span>
      </div>
      <span className="text-[11px] font-medium tracking-[0.1em] text-[var(--fg-muted)] uppercase whitespace-nowrap">
        {label}
      </span>
    </div>
  );
}
