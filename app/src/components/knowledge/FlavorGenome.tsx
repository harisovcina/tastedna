import { useRef, useMemo } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { Compound } from '../../types/flavor';
import { getFlavorColor } from '../../utils/flavorColors';

gsap.registerPlugin(useGSAP);

interface Props {
  compounds: Compound[];
}

export function FlavorGenome({ compounds }: Props) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const { sorted, total, dominant, subtle } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of compounds) {
      for (const fp of c.flavorProfile) {
        counts.set(fp, (counts.get(fp) || 0) + 1);
      }
    }
    const s = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const t = s.reduce((sum, [, c]) => sum + c, 0) || 1;
    const dom = s.filter(([, c]) => (c / t) * 100 >= 5);
    const sub = s.filter(([, c]) => (c / t) * 100 < 5);
    return { sorted: s, total: t, dominant: dom, subtle: sub };
  }, [compounds]);

  // Polar chart config
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2 - 20;
  const minR = 30;
  const maxCount = sorted.length > 0 ? sorted[0][1] : 1;

  // Animate polar wedges
  useGSAP(() => {
    if (!svgRef.current) return;
    const wedges = svgRef.current.querySelectorAll('[data-wedge]');
    wedges.forEach((wedge, i) => {
      const path = wedge as SVGPathElement;
      const targetD = path.getAttribute('d') || '';
      // Animate from center
      gsap.from(path, {
        attr: { opacity: 0 },
        duration: 0.8,
        delay: i * 0.05,
        ease: 'power3.out',
      });
      // Scale up
      gsap.from(path, {
        scale: 0,
        transformOrigin: `${cx}px ${cy}px`,
        duration: 0.8,
        delay: i * 0.05,
        ease: 'power3.out',
      });
    });
  }, { scope: svgRef, dependencies: [compounds] });

  // Build polar wedge paths
  const wedges = useMemo(() => {
    if (sorted.length === 0) return [];
    const angleStep = (2 * Math.PI) / sorted.length;
    const gap = 0.02; // radians gap between wedges

    return sorted.map(([flavor, count], i) => {
      const startAngle = i * angleStep - Math.PI / 2 + gap / 2;
      const endAngle = (i + 1) * angleStep - Math.PI / 2 - gap / 2;
      const r = minR + ((count / maxCount) * (maxR - minR));
      const color = getFlavorColor(flavor);

      const x1 = cx + minR * Math.cos(startAngle);
      const y1 = cy + minR * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(startAngle);
      const y2 = cy + r * Math.sin(startAngle);
      const x3 = cx + r * Math.cos(endAngle);
      const y3 = cy + r * Math.sin(endAngle);
      const x4 = cx + minR * Math.cos(endAngle);
      const y4 = cy + minR * Math.sin(endAngle);

      const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

      const d = [
        `M ${x1} ${y1}`,
        `L ${x2} ${y2}`,
        `A ${r} ${r} 0 ${largeArc} 1 ${x3} ${y3}`,
        `L ${x4} ${y4}`,
        `A ${minR} ${minR} 0 ${largeArc} 0 ${x1} ${y1}`,
        'Z',
      ].join(' ');

      // Label position
      const midAngle = (startAngle + endAngle) / 2;
      const labelR = r + 10;
      const lx = cx + labelR * Math.cos(midAngle);
      const ly = cy + labelR * Math.sin(midAngle);

      return { flavor, count, color, d, lx, ly, midAngle, pct: ((count / total) * 100).toFixed(1) };
    });
  }, [sorted, total, maxCount]);

  return (
    <div ref={sectionRef} data-reveal-section className="px-8 py-6">
      <h3 data-section-header className="text-lg font-bold text-[var(--fg)] mb-1">
        Flavor Genome
      </h3>
      <p data-section-header className="text-sm text-[var(--fg-muted)] mb-6">
        Complete flavor profile distribution across {compounds.length} compounds
      </p>

      {/* Polar chart */}
      <div className="flex justify-center mb-8">
        <svg ref={svgRef} width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {wedges.map((w) => (
            <path
              key={w.flavor}
              data-wedge
              d={w.d}
              fill={w.color}
              opacity={0.85}
              stroke="white"
              strokeWidth={1}
            >
              <title>{w.flavor}: {w.count} ({w.pct}%)</title>
            </path>
          ))}
          {/* Center label */}
          <text x={cx} y={cy - 4} textAnchor="middle" className="text-[11px] font-bold fill-[var(--fg)]">
            {sorted.length}
          </text>
          <text x={cx} y={cy + 10} textAnchor="middle" className="text-[11px] fill-[var(--fg-muted)]">
            flavors
          </text>
        </svg>
      </div>

      {/* Dominant notes */}
      {dominant.length > 0 && (
        <div className="mb-6">
          <div className="text-[11px] font-bold tracking-[0.2em] text-[var(--fg)] mb-3 uppercase">
            Dominant Notes
          </div>
          <div className="space-y-2">
            {dominant.map(([flavor, count]) => (
              <div key={flavor} data-stagger-item className="flex items-center gap-3">
                <span
                  className="w-3 h-3 shrink-0 rounded-sm border border-black/20"
                  style={{ backgroundColor: getFlavorColor(flavor) }}
                />
                <span className="text-sm font-medium text-[var(--fg)] w-20 truncate">
                  {flavor}
                </span>
                <div className="flex-1 h-1.5 bg-[var(--border-light)] rounded-full overflow-hidden">
                  <div
                    data-animate-bar
                    className="h-full rounded-full"
                    style={{
                      width: `${(count / maxCount) * 100}%`,
                      backgroundColor: getFlavorColor(flavor),
                    }}
                  />
                </div>
                <span
                  className="text-xs text-[var(--fg-muted)] w-12 text-right tabular-nums"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {((count / total) * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subtle notes */}
      {subtle.length > 0 && (
        <div className="mb-4">
          <div className="text-[11px] font-bold tracking-[0.2em] text-[var(--fg)] mb-3 uppercase">
            Subtle Notes
          </div>
          <div className="space-y-2">
            {subtle.map(([flavor, count]) => (
              <div key={flavor} data-stagger-item className="flex items-center gap-3">
                <span
                  className="w-3 h-3 shrink-0 rounded-sm border border-black/20"
                  style={{ backgroundColor: getFlavorColor(flavor) }}
                />
                <span className="text-sm font-medium text-[var(--fg)] w-20 truncate">
                  {flavor}
                </span>
                <div className="flex-1 h-1.5 bg-[var(--border-light)] rounded-full overflow-hidden">
                  <div
                    data-animate-bar
                    className="h-full rounded-full"
                    style={{
                      width: `${(count / maxCount) * 100}%`,
                      backgroundColor: getFlavorColor(flavor),
                    }}
                  />
                </div>
                <span
                  className="text-xs text-[var(--fg-muted)] w-12 text-right tabular-nums"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {((count / total) * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All flavor pills */}
      <div className="flex flex-wrap gap-2 mt-4">
        {sorted.map(([flavor, count]) => (
          <span
            key={flavor}
            data-stagger-item
            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[var(--bg)] border border-[var(--border-light)] rounded-full text-xs text-[var(--fg)]"
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: getFlavorColor(flavor) }}
            />
            {flavor}
            <span className="text-[var(--fg-dim)] tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>
              {count}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
