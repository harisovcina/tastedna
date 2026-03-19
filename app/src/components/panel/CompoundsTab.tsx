import { useRef, useMemo, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Search, X, ChevronDown } from 'lucide-react';
import type { Compound, Ingredient } from '../../types/flavor';
import { getFlavorColor } from '../../utils/flavorColors';
import { useFlavorStore } from '../../store/flavorStore';
import { getIngredientImageUrl } from '../../utils/ingredientImage';

gsap.registerPlugin(useGSAP);

interface Props {
  compounds: Compound[];
  accentColor: string;
  ingredient: Ingredient;
}

export function CompoundsTab({ compounds, ingredient }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dnaRef = useRef<HTMLDivElement>(null);
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);
  const allIngredients = useFlavorStore((s) => s.ingredients);

  const [hoveredFlavor, setHoveredFlavor] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { dnaSegments, flavorSummary } = useMemo(() => {
    const flavorCounts = new Map<string, number>();
    const segments: { color: string; flavor: string; width: number }[] = [];

    for (const c of compounds) {
      for (const fp of c.flavorProfile) {
        flavorCounts.set(fp, (flavorCounts.get(fp) || 0) + 1);
      }
    }

    const sorted = [...flavorCounts.entries()].sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((s, [, c]) => s + c, 0) || 1;

    for (const [flavor, count] of sorted) {
      segments.push({
        color: getFlavorColor(flavor),
        flavor,
        width: (count / total) * 100,
      });
    }

    return { dnaSegments: segments, flavorSummary: sorted };
  }, [compounds]);

  const maxCount = flavorSummary.length > 0 ? flavorSummary[0][1] : 1;

  const filteredCompounds = useMemo(() => {
    if (!search.trim()) return compounds;
    const q = search.toLowerCase();
    return compounds.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.flavorProfile.some((fp) => fp.toLowerCase().includes(q)),
    );
  }, [compounds, search]);

  // Find ingredients sharing a compound (cached per expansion)
  const getSharedIngredients = useMemo(() => {
    const cache = new Map<string, { ingredient: Ingredient; compoundCount: number }[]>();
    return (compoundId: string) => {
      if (cache.has(compoundId)) return cache.get(compoundId)!;
      const result: { ingredient: Ingredient; compoundCount: number }[] = [];
      for (const ing of allIngredients) {
        if (ing.id === ingredient.id) continue;
        if (ing.compoundIds.includes(compoundId)) {
          // Count how many compounds this ingredient shares with the current one
          let shared = 0;
          for (const cid of ing.compoundIds) {
            if (ingredient.compoundIds.includes(cid)) shared++;
          }
          result.push({ ingredient: ing, compoundCount: shared });
        }
        if (result.length >= 10) break;
      }
      result.sort((a, b) => b.compoundCount - a.compoundCount);
      cache.set(compoundId, result);
      return result;
    };
  }, [allIngredients, ingredient]);

  useGSAP(() => {
    if (!containerRef.current) return;

    if (dnaRef.current) {
      gsap.from(dnaRef.current, {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.8,
        ease: 'power3.out',
      });
    }

    const rows = containerRef.current.querySelectorAll('[data-compound-row]');
    gsap.from(rows, {
      y: 12, opacity: 0, duration: 0.3, stagger: 0.03, ease: 'power2.out', delay: 0.2,
    });

    const bars = containerRef.current.querySelectorAll('[data-flavor-bar]');
    gsap.from(bars, {
      scaleX: 0, transformOrigin: 'left center', duration: 0.5, stagger: 0.02, ease: 'power3.out', delay: 0.3,
    });
  }, { scope: containerRef, dependencies: [compounds] });

  return (
    <div ref={containerRef} className="space-y-5">
      {/* Flavor Profile */}
      <div className="px-5">
        <div className="flex items-baseline justify-between mb-3">
          <span className="text-[11px] font-bold tracking-[0.2em] text-[var(--fg)]">
            Flavor Profile
          </span>
          <span className="text-[11px] text-[var(--fg-muted)]">
            {compounds.length} compounds
          </span>
        </div>

        <div
          ref={dnaRef}
          className="h-2.5 overflow-hidden flex border border-[var(--border)] rounded-full"
        >
          {dnaSegments.map((seg) => {
            const isActive = hoveredFlavor === seg.flavor;
            const isDimmed = hoveredFlavor !== null && !isActive;
            return (
              <div
                key={seg.flavor}
                className="h-full relative cursor-pointer"
                style={{
                  width: `${Math.max(seg.width, 0.5)}%`,
                  backgroundColor: seg.color,
                  opacity: isDimmed ? 0.25 : 1,
                  transition: 'opacity 0.15s, transform 0.15s',
                  transform: isActive ? 'scaleY(1.6)' : 'scaleY(1)',
                  transformOrigin: 'center',
                  zIndex: isActive ? 10 : 0,
                  position: 'relative',
                }}
                onMouseEnter={() => setHoveredFlavor(seg.flavor)}
                onMouseLeave={() => setHoveredFlavor(null)}
              >
                {isActive && (
                  <div
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded text-[11px] font-bold text-white whitespace-nowrap pointer-events-none z-30"
                    style={{ backgroundColor: '#374151' }}
                  >
                    {seg.flavor}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-3 space-y-1.5">
          {flavorSummary.slice(0, 8).map(([flavor, count]) => {
            const isActive = hoveredFlavor === flavor;
            const isDimmed = hoveredFlavor !== null && !isActive;
            return (
              <div
                key={flavor}
                className="flex items-center gap-2 cursor-pointer rounded-md px-1 -mx-1 transition-colors"
                style={{
                  opacity: isDimmed ? 0.35 : 1,
                  transition: 'opacity 0.15s',
                  backgroundColor: isActive ? `${getFlavorColor(flavor)}14` : 'transparent',
                }}
                onMouseEnter={() => setHoveredFlavor(flavor)}
                onMouseLeave={() => setHoveredFlavor(null)}
              >
                <span
                  className="w-2.5 h-2.5 shrink-0 border border-black/20 rounded-sm transition-transform"
                  style={{
                    backgroundColor: getFlavorColor(flavor),
                    transform: isActive ? 'scale(1.3)' : 'scale(1)',
                  }}
                />
                <span className="text-[11px] font-bold w-16 truncate text-[var(--fg)]">
                  {flavor}
                </span>
                <div className="flex-1 h-[3px] bg-[var(--border-light)] rounded-full overflow-hidden">
                  <div
                    data-flavor-bar
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${(count / maxCount) * 100}%`,
                      backgroundColor: getFlavorColor(flavor),
                      height: isActive ? '5px' : '3px',
                      marginTop: isActive ? '-1px' : '0',
                    }}
                  />
                </div>
                <span className="text-[11px] tabular-nums text-[var(--fg-muted)] w-4 text-right">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mx-5 h-px bg-[var(--border-light)]" />

      {/* Compound List */}
      <div className="px-5">
        <div className="flex items-baseline justify-between mb-2">
          <span className="text-[11px] font-bold tracking-[0.2em] text-[var(--fg)]">
            Compounds
          </span>
        </div>

        {/* Search */}
        <div className="relative mb-3">
          <label htmlFor="compound-search" className="sr-only">Search compounds or flavors</label>
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--fg-dim)]" />
          <input
            id="compound-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search compounds or flavors..."
            className="w-full pl-7 pr-7 py-1.5 text-[11px] rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none focus:border-[var(--fg-muted)] transition-colors"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors"
            >
              <X size={11} />
            </button>
          )}
        </div>

        {search && (
          <div className="text-[11px] text-[var(--fg-muted)] mb-2">
            {filteredCompounds.length} result{filteredCompounds.length !== 1 ? 's' : ''}
          </div>
        )}

        <div className="space-y-1.5">
          {filteredCompounds.map((c) => {
            const isExpanded = expandedId === c.id;
            const shared = isExpanded ? getSharedIngredients(c.id) : [];

            return (
              <div
                key={c.id}
                data-compound-row
                className={`rounded-lg border transition-colors ${
                  isExpanded
                    ? 'border-[var(--border)] bg-[var(--bg)]'
                    : 'border-[var(--border-light)] bg-[var(--bg)] hover:border-[var(--border)]'
                }`}
              >
                {/* Header — click to expand */}
                <div
                  className="flex items-center gap-2.5 p-2.5 cursor-pointer"
                  onClick={() => setExpandedId(isExpanded ? null : c.id)}
                >
                  {/* Flavor color squares with tooltips */}
                  <div className="flex gap-0.5 shrink-0">
                    {c.flavorProfile.slice(0, 4).map((fp) => (
                      <span
                        key={fp}
                        className="relative group w-3 h-3 rounded-sm border border-black/15"
                        style={{ backgroundColor: getFlavorColor(fp) }}
                      >
                        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-1.5 py-0.5 rounded bg-[var(--fg)] text-white text-[11px] font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-30">
                          {fp}
                        </span>
                      </span>
                    ))}
                    {c.flavorProfile.length > 4 && (
                      <span className="text-[11px] font-bold text-[var(--fg-dim)] self-center ml-0.5">
                        +{c.flavorProfile.length - 4}
                      </span>
                    )}
                  </div>

                  {/* Name */}
                  <span
                    className="flex-1 min-w-0 text-[11px] font-bold text-[var(--fg)] truncate"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    {c.name}
                  </span>

                  {/* Flavor pills (collapsed: top 2) */}
                  <div className="flex gap-1 shrink-0">
                    {c.flavorProfile.slice(0, 2).map((fp) => (
                      <span
                        key={fp}
                        className="px-1.5 py-px rounded text-[11px] font-medium"
                        style={{ backgroundColor: `${getFlavorColor(fp)}18`, color: getFlavorColor(fp) }}
                      >
                        {fp}
                      </span>
                    ))}
                  </div>

                  <ChevronDown
                    size={12}
                    className={`shrink-0 text-[var(--fg-dim)] transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                  />
                </div>

                {/* Expanded: shared ingredients */}
                {isExpanded && (
                  <div className="px-2.5 pb-2.5">
                    {/* All flavor notes */}
                    <div className="flex flex-wrap gap-1 mb-3">
                      {c.flavorProfile.map((fp) => (
                        <span
                          key={fp}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium"
                          style={{ backgroundColor: `${getFlavorColor(fp)}18`, color: getFlavorColor(fp) }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getFlavorColor(fp) }} />
                          {fp}
                        </span>
                      ))}
                    </div>

                    <div className="border-t border-[var(--border-light)] pt-2.5">
                      <div className="text-[11px] font-bold tracking-[0.15em] text-[var(--fg-muted)] uppercase mb-2">
                        Also found in
                      </div>
                      {shared.length > 0 ? (
                        <div className="space-y-1">
                          {shared.map(({ ingredient: ing, compoundCount }) => (
                            <button
                              key={ing.id}
                              onClick={(e) => { e.stopPropagation(); selectIngredient(ing.id); }}
                              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-[var(--hover-bg)] transition-colors text-left"
                            >
                              <img
                                src={getIngredientImageUrl(ing.name)}
                                alt={ing.name}
                                className="w-6 h-6 rounded-md object-cover shrink-0 border border-[var(--border-light)]"
                                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                              />
                              <span className="flex-1 min-w-0 text-[11px] font-medium text-[var(--fg)] truncate">
                                {ing.name}
                              </span>
                              <span className="text-[11px] text-[var(--fg-dim)] tabular-nums shrink-0">
                                {compoundCount} shared
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[var(--fg-dim)]">Unique to this ingredient</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {search && filteredCompounds.length === 0 && (
            <div className="py-6 text-center text-[11px] text-[var(--fg-dim)]">
              No compounds match "{search}"
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
