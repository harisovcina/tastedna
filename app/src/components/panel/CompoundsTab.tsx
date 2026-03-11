import { useRef, useMemo } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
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
          {dnaSegments.map((seg) => (
            <div
              key={seg.flavor}
              className="h-full relative group"
              style={{
                width: `${Math.max(seg.width, 0.5)}%`,
                backgroundColor: seg.color,
              }}
            >
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded text-[9px] font-bold text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-30" style={{ backgroundColor: '#374151' }}>
                {seg.flavor}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 space-y-1.5">
          {flavorSummary.slice(0, 8).map(([flavor, count]) => (
            <div key={flavor} className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 shrink-0 border border-black/20 rounded-sm"
                style={{ backgroundColor: getFlavorColor(flavor) }}
              />
              <span className="text-[10px] font-bold text-[var(--fg)] w-16 truncate">
                {flavor}
              </span>
              <div className="flex-1 h-[3px] bg-[var(--border-light)] rounded-full overflow-hidden">
                <div
                  data-flavor-bar
                  className="h-full rounded-full"
                  style={{
                    width: `${(count / maxCount) * 100}%`,
                    backgroundColor: getFlavorColor(flavor),
                  }}
                />
              </div>
              <span className="text-[10px] tabular-nums text-[var(--fg-muted)] w-4 text-right">
                {count}
              </span>
            </div>
          ))}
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

        <div className="border-t border-[var(--border)]">
          {compounds.map((c) => {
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
                    <div className={`mt-1 h-[2px] w-full overflow-hidden ${isSelected ? 'bg-white/20' : 'bg-[var(--border-light)]'}`}>
                      <div
                        className={`h-full ${isSelected ? 'bg-white' : 'bg-[var(--fg)]'}`}
                        style={{ width: `${intensity * 100}%` }}
                      />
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
        </div>
      </div>
    </div>
  );
}
