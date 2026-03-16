import { useRef, useMemo, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Search, X } from 'lucide-react';
import type { Compound } from '../../types/flavor';
import { getFlavorColor } from '../../utils/flavorColors';
import { useFlavorStore } from '../../store/flavorStore';

gsap.registerPlugin(useGSAP);

interface Props {
  compounds: Compound[];
  accentColor: string;
}

export function CompoundsTab({ compounds }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dnaRef = useRef<HTMLDivElement>(null);
  const selectedCompound = useFlavorStore((s) => s.selectedCompound);
  const setSelectedCompound = useFlavorStore((s) => s.setSelectedCompound);

  const [hoveredFlavor, setHoveredFlavor] = useState<string | null>(null);
  const [search, setSearch] = useState('');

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
          <span className="text-[10px] font-bold tracking-[0.2em] text-[var(--fg)]">
            Flavor Profile
          </span>
          <span className="text-[10px] text-[var(--fg-muted)]">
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
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded text-[9px] font-bold text-white whitespace-nowrap pointer-events-none z-30"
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
                <span className={`text-[10px] font-bold w-16 truncate transition-colors ${isActive ? 'text-[var(--fg)]' : 'text-[var(--fg)]'}`}>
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
                <span className="text-[10px] tabular-nums text-[var(--fg-muted)] w-4 text-right">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mx-5 h-px bg-[var(--border-light)]" />

      {/* Compound Ledger — clickable for compound highlight */}
      <div className="px-5">
        <div className="flex items-baseline justify-between mb-2">
          <span className="text-[10px] font-bold tracking-[0.2em] text-[var(--fg)]">
            Compounds
          </span>
          {selectedCompound && (
            <button
              onClick={() => setSelectedCompound(null)}
              className="text-[10px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              Clear highlight
            </button>
          )}
        </div>

        {/* Search */}
        <div className="relative mb-2">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--fg-dim)]" />
          <input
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
          <div className="text-[10px] text-[var(--fg-muted)] mb-1.5">
            {filteredCompounds.length} result{filteredCompounds.length !== 1 ? 's' : ''}
          </div>
        )}

        <div className="border-t border-[var(--border)]">
          {filteredCompounds.map((c) => {
            const intensity = Math.min(1, c.flavorProfile.length / 10);
            const isSelected = selectedCompound === c.id;

            return (
              <div
                key={c.id}
                data-compound-row
                className={`border-b border-[var(--border-light)] py-2 flex items-center gap-3 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[var(--fg)] -mx-5 px-5'
                    : 'hover:bg-[var(--hover-bg)]'
                }`}
                onClick={() => setSelectedCompound(c.id)}
              >
                <div className="flex-1 min-w-0">
                  <span
                    className={`text-[11px] font-bold truncate block ${
                      isSelected ? 'text-white' : 'text-[var(--fg)]'
                    }`}
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    {c.name}
                  </span>
                  {c.flavorProfile.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {c.flavorProfile.map((fp) => (
                        <span
                          key={fp}
                          className="inline-flex items-center gap-1 px-1.5 py-px rounded text-[9px] font-medium"
                          style={
                            isSelected
                              ? { backgroundColor: 'rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.85)' }
                              : { backgroundColor: `${getFlavorColor(fp)}18`, color: getFlavorColor(fp) }
                          }
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: isSelected ? 'rgba(255,255,255,0.6)' : getFlavorColor(fp) }}
                          />
                          {fp}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex gap-1 shrink-0">
                  {c.flavorProfile.slice(0, 4).map((fp) => (
                    <span
                      key={fp}
                      className={`w-3 h-3 rounded-sm ${isSelected ? 'border-white/30' : 'border-black/20'} border`}
                      style={{ backgroundColor: getFlavorColor(fp) }}
                      title={fp}
                    />
                  ))}
                  {c.flavorProfile.length > 4 && (
                    <span className={`text-[9px] font-bold self-center ml-0.5 ${isSelected ? 'text-white/60' : 'text-[var(--fg-muted)]'}`}>
                      +{c.flavorProfile.length - 4}
                    </span>
                  )}
                </div>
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
