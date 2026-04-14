import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { Ingredient, Compound } from '../../types/flavor';
import { useFlavorStore } from '../../store/flavorStore';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { getOverlapContext } from '../../utils/categoryBaselines';

gsap.registerPlugin(useGSAP);

interface Props {
  ingredientA: Ingredient;
  ingredientB: Ingredient;
  onBack: () => void;
}

interface SideNode {
  label: string;
  count: number;
  norm: number;
}

interface BridgeLink {
  leftIdx: number;
  rightIdx: number;
  leftLabel: string;
  rightLabel: string;
  weight: number;
  norm: number;
  isSameLabel: boolean;
}

function buildDescriptorProfile(compoundIds: string[], compoundMap: Map<string, Compound>): Map<string, number> {
  const freq = new Map<string, number>();
  for (const cid of compoundIds) {
    const c = compoundMap.get(cid);
    if (!c) continue;
    for (const fp of c.flavorProfile) {
      const key = fp.toLowerCase();
      if (['very mild', 'mild', 'bland', 'odorless', 'faint', 'weak', 'natural', 'pleasant'].includes(key)) continue;
      freq.set(key, (freq.get(key) ?? 0) + 1);
    }
  }
  return freq;
}

const COLOR_A = '#2d3047';
const COLOR_B = '#b5838d';

export function CompareView({ ingredientA, ingredientB, onBack }: Props) {
  const compoundMap = useFlavorStore((s) => s.compoundMap);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredLink, setHoveredLink] = useState<number | null>(null);
  const [hoveredNode, setHoveredNode] = useState<{ side: 'l' | 'r'; idx: number } | null>(null);
  const [showAll, setShowAll] = useState(false);

  useGSAP(() => {
    if (!containerRef.current) return;
    const tl = gsap.timeline();
    tl.from('[data-compare-header]', { y: -12, opacity: 0, duration: 0.25, ease: 'power3.out' });
    tl.from('[data-compare-badge]', { scale: 0, opacity: 0, duration: 0.3, ease: 'back.out(2)' }, '-=0.1');
    tl.from('[data-left-node]', { x: -20, opacity: 0, duration: 0.2, ease: 'back.out(1.7)', stagger: 0.025 }, '-=0.15');
    tl.from('[data-right-node]', { x: 20, opacity: 0, duration: 0.2, ease: 'back.out(1.7)', stagger: 0.025 }, '-=0.3');
    tl.from('[data-match-link]', { opacity: 0, duration: 0.3, ease: 'power2.out', stagger: 0.02 }, '-=0.15');
  }, { scope: containerRef, dependencies: [ingredientA.id, ingredientB.id] });

  const { leftNodes, rightNodes, links, sharedCount, overlapPct } = useMemo(() => {
    const compoundsA = new Set(ingredientA.compoundIds);
    const compoundsB = new Set(ingredientB.compoundIds);
    const sharedIds = [...compoundsA].filter((id) => compoundsB.has(id));

    const profileA = buildDescriptorProfile(ingredientA.compoundIds, compoundMap);
    const profileB = buildDescriptorProfile(ingredientB.compoundIds, compoundMap);

    // Each side: sorted independently by own count, top 12
    const topA = [...profileA.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
    const topB = [...profileB.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);

    const maxA = topA[0]?.[1] ?? 1;
    const maxB = topB[0]?.[1] ?? 1;

    const left: SideNode[] = topA.map(([label, count]) => ({ label, count, norm: count / maxA }));
    const right: SideNode[] = topB.map(([label, count]) => ({ label, count, norm: count / maxB }));

    // Build ALL cross-label links through shared compounds
    const leftIdxByLabel = new Map(left.map((n, i) => [n.label, i]));
    const rightIdxByLabel = new Map(right.map((n, i) => [n.label, i]));
    const linkMap = new Map<string, number>();

    for (const cid of sharedIds) {
      const c = compoundMap.get(cid);
      if (!c) continue;
      const lHits = c.flavorProfile.filter((fp) => leftIdxByLabel.has(fp.toLowerCase()));
      const rHits = c.flavorProfile.filter((fp) => rightIdxByLabel.has(fp.toLowerCase()));
      for (const lh of lHits) {
        for (const rh of rHits) {
          const key = `${leftIdxByLabel.get(lh.toLowerCase())}→${rightIdxByLabel.get(rh.toLowerCase())}`;
          linkMap.set(key, (linkMap.get(key) ?? 0) + 1);
        }
      }
    }

    const allLinks: BridgeLink[] = [...linkMap.entries()].map(([key, weight]) => {
      const [li, ri] = key.split('→').map(Number);
      return {
        leftIdx: li, rightIdx: ri,
        leftLabel: left[li].label, rightLabel: right[ri].label,
        weight, norm: 0,
        isSameLabel: left[li].label === right[ri].label,
      };
    });
    const maxW = Math.max(...allLinks.map((l) => l.weight), 1);
    for (const l of allLinks) l.norm = l.weight / maxW;

    // Sort: cross-label first, then same-label on top, weakest first within each group
    allLinks.sort((a, b) => {
      if (a.isSameLabel !== b.isSameLabel) return a.isSameLabel ? 1 : -1;
      return a.norm - b.norm;
    });

    const union = new Set([...compoundsA, ...compoundsB]);
    return {
      leftNodes: left,
      rightNodes: right,
      links: allLinks,
      sharedCount: sharedIds.length,
      overlapPct: union.size > 0 ? Math.round((sharedIds.length / union.size) * 100) : 0,
    };
  }, [ingredientA, ingredientB, compoundMap]);

  // Context label (e.g. "Typical for flower-spice")
  const [contextLabel, setContextLabel] = useState<string | null>(null);
  useEffect(() => {
    getOverlapContext(overlapPct / 100, ingredientA.category, ingredientB.category)
      .then(setContextLabel);
  }, [overlapPct, ingredientA.category, ingredientB.category]);

  // Layout
  const W = 370;
  const ROW_H = 40;
  const maxRows = Math.max(leftNodes.length, rightNodes.length, 3);
  const H = maxRows * ROW_H + 20;
  const LEFT_X = 108;
  const RIGHT_X = W - 108;
  const leftOffset = (H - leftNodes.length * ROW_H) / 2;
  const rightOffset = (H - rightNodes.length * ROW_H) / 2;
  const ly = (i: number) => leftOffset + i * ROW_H + ROW_H / 2;
  const ry = (i: number) => rightOffset + i * ROW_H + ROW_H / 2;

  const hasLinkHover = hoveredLink !== null;
  const hasNodeHover = hoveredNode !== null;
  // Strongest SAME-LABEL link (last same-label in sorted array)
  const strongestIdx = useMemo(() => {
    for (let i = links.length - 1; i >= 0; i--) {
      if (links[i].isSameLabel) return i;
    }
    return -1;
  }, [links]);

  // All links connected to hovered node
  const nodeLinkedIdxs = useMemo(() => {
    const set = new Set<number>();
    if (!hoveredNode) return set;
    links.forEach((l, i) => {
      if (hoveredNode.side === 'l' && l.leftIdx === hoveredNode.idx) set.add(i);
      if (hoveredNode.side === 'r' && l.rightIdx === hoveredNode.idx) set.add(i);
    });
    return set;
  }, [hoveredNode, links]);

  return (
    <div ref={containerRef} className="px-4 pb-6">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 mb-3 px-2 py-1 text-[11px] font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] rounded-lg hover:bg-[var(--hover-bg)] transition-colors"
      >
        <ArrowLeft size={13} />
        Back to pairings
      </button>

      {/* Header */}
      <div data-compare-header className="flex items-center justify-between mb-1 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src={getIngredientImageUrl(ingredientA.name)} alt="" className="w-9 h-9 rounded-xl object-cover border-2 shadow-sm" style={{ borderColor: COLOR_A + '40' }} />
          <div className="min-w-0">
            <div className="text-[13px] font-bold truncate" style={{ color: COLOR_A }}>{ingredientA.name}</div>
            <div className="text-[11px] text-[var(--fg-dim)]">Flavour Profile</div>
          </div>
        </div>
        <div data-compare-badge className="shrink-0 w-16 h-16 rounded-full border-2 border-[var(--border)] flex flex-col items-center justify-center bg-[var(--bg)]">
          <div className="text-[18px] font-black leading-none text-[var(--fg)]">{overlapPct}%</div>
          <div className="text-[11px] font-bold text-[var(--fg-dim)] uppercase tracking-wider mt-0.5">{sharedCount} shared</div>
        </div>
        <div className="flex items-center gap-2.5 min-w-0 justify-end">
          <div className="min-w-0 text-right">
            <div className="text-[13px] font-bold truncate" style={{ color: COLOR_B }}>{ingredientB.name}</div>
            <div className="text-[11px] text-[var(--fg-dim)]">Flavour Profile</div>
          </div>
          <img src={getIngredientImageUrl(ingredientB.name)} alt="" className="w-9 h-9 rounded-xl object-cover border-2 shadow-sm" style={{ borderColor: COLOR_B + '40' }} />
        </div>
      </div>

      {contextLabel && (
        <div className="flex items-center justify-center gap-2 px-1 my-2">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--border)] to-transparent" />
          <span className="shrink-0 px-3 py-1 rounded-full text-[12px] font-medium text-[var(--fg-muted)]
                           bg-white/60 backdrop-blur-sm border border-[var(--border-light)] shadow-sm">
            {contextLabel}
          </span>
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--border)] to-transparent" />
        </div>
      )}

      {!contextLabel && <div className="h-px bg-[var(--border-light)] mx-1 mb-2" />}

      {/* Graph */}
      <div
        className="relative"
        onMouseEnter={() => setShowAll(true)}
        onMouseLeave={() => { setShowAll(false); setHoveredLink(null); }}
      >
        <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="select-none" style={{ minHeight: `${Math.max(H, 280)}px` }}>
          {/* Same-label links only */}
          {links.map((link, i) => {
            const sy = ly(link.leftIdx);
            const ty = ry(link.rightIdx);
            const isStrongest = i === strongestIdx;
            const isLinkHovered = hoveredLink === i;
            const isNodeLinked = nodeLinkedIdxs.has(i);
            const sw = 1.5 + link.norm * 10;
            const cpx = W / 2;

            let opacity: number;
            let width = sw;
            if (hasLinkHover) {
              opacity = isLinkHovered ? 0.7 : 0.04;
              if (isLinkHovered) width = sw + 2;
            } else if (hasNodeHover) {
              // Show ALL connections from hovered node — same-label brighter than cross
              if (isNodeLinked) {
                opacity = link.isSameLabel ? 0.6 : 0.3;
                width = sw + 1;
              } else {
                opacity = 0.03;
              }
            } else if (showAll) {
              opacity = link.isSameLabel ? 0.4 : 0.08;
            } else {
              // Default: only strongest same-label visible
              opacity = isStrongest ? 0.7 : 0.02;
              if (isStrongest) width = sw + 2;
            }

            return (
              <g
                key={i}
                data-match-link
                onMouseEnter={() => setHoveredLink(i)}
                onMouseLeave={() => setHoveredLink(null)}
                style={{ cursor: 'pointer' }}
              >
                <path
                  d={`M${LEFT_X + 10} ${sy} C${cpx} ${sy}, ${cpx} ${ty}, ${RIGHT_X - 10} ${ty}`}
                  fill="none" stroke="transparent" strokeWidth={Math.max(sw + 10, 16)}
                />
                <path
                  d={`M${LEFT_X + 10} ${sy} C${cpx} ${sy}, ${cpx} ${ty}, ${RIGHT_X - 10} ${ty}`}
                  fill="none"
                  stroke={link.isSameLabel ? COLOR_A : `${COLOR_A}80`}
                  strokeWidth={width}
                  opacity={opacity}
                  strokeLinecap="round"
                  strokeDasharray={link.isSameLabel ? '' : '4 3'}
                  style={{ transition: 'opacity 0.2s, stroke-width 0.15s' }}
                />
              </g>
            );
          })}

          {/* Left nodes */}
          {leftNodes.map((node, i) => {
            const y = ly(i);
            const r = 5 + node.norm * 15;
            const isThisHovered = hoveredNode?.side === 'l' && hoveredNode.idx === i;
            const linkedToHoveredLink = hasLinkHover && links[hoveredLink!]?.leftIdx === i;
            const linkedToHoveredNode = hasNodeHover && [...nodeLinkedIdxs].some((li) => links[li]?.leftIdx === i);
            const isStrongestNode = strongestIdx >= 0 && links[strongestIdx]?.leftIdx === i;

            let dimmed: boolean;
            if (hasLinkHover) dimmed = !linkedToHoveredLink;
            else if (hasNodeHover) dimmed = !isThisHovered && !linkedToHoveredNode;
            else if (showAll) dimmed = false;
            else dimmed = !isStrongestNode;
            return (
              <g
                key={`l-${i}`} data-left-node
                onMouseEnter={() => setHoveredNode({ side: 'l', idx: i })}
                onMouseLeave={() => setHoveredNode(null)}
                style={{ cursor: 'pointer' }}
              >
                {isThisHovered && <circle cx={LEFT_X} cy={y} r={r + 5} fill={COLOR_A} opacity={0.08} />}
                <circle cx={LEFT_X} cy={y} r={r} fill={COLOR_A} opacity={dimmed ? 0.12 : 0.85} style={{ transition: 'opacity 0.15s' }} />
                {r > 10 && (
                  <text x={LEFT_X} y={y} textAnchor="middle" dominantBaseline="central" className="pointer-events-none" fill="white" fontSize="8" fontWeight="800">
                    {node.count}
                  </text>
                )}
                <text
                  x={LEFT_X - r - 5} y={y} textAnchor="end" dominantBaseline="central"
                  fill="var(--fg)" fontSize="10" fontWeight="600"
                  opacity={dimmed ? 0.2 : 1} style={{ transition: 'opacity 0.15s' }}
                  className="pointer-events-none capitalize"
                >
                  {node.label}
                </text>
              </g>
            );
          })}

          {/* Right nodes */}
          {rightNodes.map((node, i) => {
            const y = ry(i);
            const r = 5 + node.norm * 15;
            const isThisHovered = hoveredNode?.side === 'r' && hoveredNode.idx === i;
            const linkedToHoveredLink = hasLinkHover && links[hoveredLink!]?.rightIdx === i;
            const linkedToHoveredNode = hasNodeHover && [...nodeLinkedIdxs].some((li) => links[li]?.rightIdx === i);
            const isStrongestNode = strongestIdx >= 0 && links[strongestIdx]?.rightIdx === i;

            let dimmed: boolean;
            if (hasLinkHover) dimmed = !linkedToHoveredLink;
            else if (hasNodeHover) dimmed = !isThisHovered && !linkedToHoveredNode;
            else if (showAll) dimmed = false;
            else dimmed = !isStrongestNode;
            return (
              <g
                key={`r-${i}`} data-right-node
                onMouseEnter={() => setHoveredNode({ side: 'r', idx: i })}
                onMouseLeave={() => setHoveredNode(null)}
                style={{ cursor: 'pointer' }}
              >
                {isThisHovered && <circle cx={RIGHT_X} cy={y} r={r + 5} fill={COLOR_B} opacity={0.1} />}
                <circle cx={RIGHT_X} cy={y} r={r} fill={COLOR_B} opacity={dimmed ? 0.12 : 0.85} style={{ transition: 'opacity 0.15s' }} />
                {r > 10 && (
                  <text x={RIGHT_X} y={y} textAnchor="middle" dominantBaseline="central" className="pointer-events-none" fill="white" fontSize="8" fontWeight="800">
                    {node.count}
                  </text>
                )}
                <text
                  x={RIGHT_X + r + 5} y={y} textAnchor="start" dominantBaseline="central"
                  fill="var(--fg)" fontSize="10" fontWeight="600"
                  opacity={dimmed ? 0.2 : 1} style={{ transition: 'opacity 0.15s' }}
                  className="pointer-events-none capitalize"
                >
                  {node.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Tooltip */}
        {hoveredLink !== null && links[hoveredLink] && (() => {
          const link = links[hoveredLink];
          const sy = ly(link.leftIdx);
          const ty = ry(link.rightIdx);
          const midY = ((sy + ty) / 2) / H * 100;
          return (
            <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none z-50" style={{ top: `${midY}%` }}>
              <div className="px-3 py-1.5 rounded-lg bg-[var(--fg)] text-white text-[11px] font-medium text-center whitespace-nowrap shadow-xl capitalize">
                {link.isSameLabel
                  ? `${link.leftLabel}: ${link.weight} shared compounds`
                  : `${link.leftLabel} → ${link.rightLabel}: ${link.weight} shared`}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Legend */}
      <div className="mt-1 flex items-center justify-center gap-5 text-[11px] text-[var(--fg-dim)] font-medium">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLOR_A }} />
          {ingredientA.name}
        </span>
        <span>Hover to reveal all connections</span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLOR_B }} />
          {ingredientB.name}
        </span>
      </div>
    </div>
  );
}
