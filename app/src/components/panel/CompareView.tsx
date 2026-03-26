import { useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { Ingredient, Compound } from '../../types/flavor';
import { useFlavorStore } from '../../store/flavorStore';
import { getFlavorColor } from '../../utils/flavorColors';
import { getIngredientImageUrl } from '../../utils/ingredientImage';

gsap.registerPlugin(useGSAP);

interface Props {
  ingredientA: Ingredient;
  ingredientB: Ingredient;
  onBack: () => void;
}

interface FlavorNode {
  label: string;
  count: number;
  color: string;
  /** Normalized 0-1 relative to max on its own side */
  norm: number;
}

interface FlavorLink {
  sourceIdx: number;
  targetIdx: number;
  weight: number;
  /** Normalized 0-1 relative to max link */
  norm: number;
  compounds: string[];
}

// Map raw compound descriptors to taxonomy categories (mirrors enrich.py)
const TAXONOMY: Record<string, string> = {
  meaty: 'savory', meat: 'savory', beefy: 'savory', beef: 'savory', chicken: 'savory',
  lamb: 'savory', pork: 'savory', bacon: 'savory', ham: 'savory', sausage: 'savory',
  bouillon: 'savory', gravy: 'savory', brothy: 'savory', 'roasted meat': 'savory', 'roast beef': 'savory',
  mushroom: 'umami', truffle: 'umami', fungal: 'umami',
  cheese: 'umami', cheesy: 'umami', fermented: 'umami', yeast: 'umami', soy: 'umami',
  smoky: 'smoky', smoke: 'smoky', smoked: 'smoky',
  roasted: 'roasted', roast: 'roasted', toasted: 'roasted', coffee: 'roasted', cocoa: 'roasted',
  chocolate: 'roasted', malt: 'roasted', baked: 'roasted', bready: 'roasted', bread: 'roasted',
  burnt: 'roasted', popcorn: 'roasted',
  caramel: 'caramel', toffee: 'caramel', butterscotch: 'caramel', maple: 'caramel',
  'burnt sugar': 'caramel', molasses: 'caramel',
  nutty: 'nutty', nut: 'nutty', almond: 'nutty', hazelnut: 'nutty', peanut: 'nutty',
  walnut: 'nutty', coconut: 'nutty', pistachio: 'nutty', cashew: 'nutty',
  creamy: 'creamy', buttery: 'creamy', butter: 'creamy', milky: 'creamy', dairy: 'creamy',
  cream: 'creamy', milk: 'creamy',
  fatty: 'fatty', fat: 'fatty', oily: 'fatty', waxy: 'fatty', tallow: 'fatty',
  spicy: 'spicy', pungent: 'spicy', peppery: 'spicy', pepper: 'spicy', warm: 'spicy',
  clove: 'spicy', cinnamon: 'spicy', anise: 'spicy', cumin: 'spicy', ginger: 'spicy',
  horseradish: 'spicy', mustard: 'spicy', wasabi: 'spicy',
  herbal: 'herbal', herb: 'herbal', minty: 'herbal', mint: 'herbal', eucalyptus: 'herbal',
  camphor: 'herbal', thyme: 'herbal', basil: 'herbal', rosemary: 'herbal', dill: 'herbal',
  earthy: 'earthy', earth: 'earthy', woody: 'earthy', wood: 'earthy', mossy: 'earthy',
  tobacco: 'earthy', leather: 'earthy', cedar: 'earthy', pine: 'earthy', soil: 'earthy',
  floral: 'floral', flower: 'floral', rose: 'floral', jasmine: 'floral', violet: 'floral',
  lavender: 'floral', honey: 'floral', geranium: 'floral',
  citrus: 'citrus', lemon: 'citrus', lime: 'citrus', orange: 'citrus', grapefruit: 'citrus',
  bergamot: 'citrus', tangy: 'citrus', tart: 'citrus',
  fruity: 'fruity', fruit: 'fruity', apple: 'fruity', pear: 'fruity', peach: 'fruity',
  cherry: 'fruity', banana: 'fruity', melon: 'fruity', grape: 'fruity', plum: 'fruity',
  tropical: 'tropical', pineapple: 'tropical', mango: 'tropical', 'passion fruit': 'tropical',
  berry: 'berry', strawberry: 'berry', raspberry: 'berry', blackberry: 'berry', blueberry: 'berry',
  sour: 'sour', acidic: 'sour', vinegar: 'sour', sharp: 'sour',
  sulfurous: 'sulfurous', sulfury: 'sulfurous', onion: 'sulfurous', garlic: 'sulfurous',
  cabbage: 'sulfurous', egg: 'sulfurous',
  fishy: 'marine', fish: 'marine', seaweed: 'marine', shellfish: 'marine', shrimp: 'marine',
  sweet: 'sweet', sugar: 'sweet', vanilla: 'vanilla', vanillin: 'vanilla',
  bitter: 'bitter',
  vegetable: 'vegetal', celery: 'vegetal', cucumber: 'vegetal', tomato: 'vegetal', potato: 'vegetal',
};

function categorizeCompound(compound: Compound): string[] {
  const cats = new Set<string>();
  for (const fp of compound.flavorProfile) {
    const cat = TAXONOMY[fp.toLowerCase()];
    if (cat) cats.add(cat);
  }
  return [...cats];
}

export function CompareView({ ingredientA, ingredientB, onBack }: Props) {
  const compoundMap = useFlavorStore((s) => s.compoundMap);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredLink, setHoveredLink] = useState<number | null>(null);
  const [hoveredNode, setHoveredNode] = useState<{ side: 'left' | 'right'; idx: number } | null>(null);

  // Entrance animation
  useGSAP(() => {
    if (!containerRef.current) return;
    const tl = gsap.timeline();

    // Header fades in
    tl.from('[data-compare-header]', {
      y: -12, opacity: 0, duration: 0.25, ease: 'power3.out',
    });

    // Overlap badge pops
    tl.from('[data-compare-badge]', {
      scale: 0, opacity: 0, duration: 0.3, ease: 'back.out(2)',
    }, '-=0.1');

    // Left nodes stagger in from left
    tl.from('[data-left-node]', {
      x: -25, opacity: 0, scale: 0.6, duration: 0.25, ease: 'back.out(1.7)', stagger: 0.03,
    }, '-=0.15');

    // Right nodes stagger in from right
    tl.from('[data-right-node]', {
      x: 25, opacity: 0, scale: 0.6, duration: 0.25, ease: 'back.out(1.7)', stagger: 0.03,
    }, '-=0.3');

    // Links draw in
    tl.from('[data-compare-link]', {
      opacity: 0, duration: 0.3, ease: 'power2.out', stagger: 0.02,
    }, '-=0.15');
  }, { scope: containerRef, dependencies: [ingredientA.id, ingredientB.id] });

  const { leftNodes, rightNodes, links, sharedCount, totalA, totalB, overlapPct } = useMemo(() => {
    const compoundsA = new Set(ingredientA.compoundIds);
    const compoundsB = new Set(ingredientB.compoundIds);
    const shared = [...compoundsA].filter((id) => compoundsB.has(id));

    const leftCats = new Map<string, { count: number; compoundNames: string[] }>();
    const rightCats = new Map<string, { count: number; compoundNames: string[] }>();

    for (const cid of ingredientA.compoundIds) {
      const c = compoundMap.get(cid);
      if (!c) continue;
      for (const cat of categorizeCompound(c)) {
        const e = leftCats.get(cat) ?? { count: 0, compoundNames: [] };
        e.count++;
        if (e.compoundNames.length < 5) e.compoundNames.push(c.name);
        leftCats.set(cat, e);
      }
    }
    for (const cid of ingredientB.compoundIds) {
      const c = compoundMap.get(cid);
      if (!c) continue;
      for (const cat of categorizeCompound(c)) {
        const e = rightCats.get(cat) ?? { count: 0, compoundNames: [] };
        e.count++;
        if (e.compoundNames.length < 5) e.compoundNames.push(c.name);
        rightCats.set(cat, e);
      }
    }

    const leftSorted = [...leftCats.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 10);
    const rightSorted = [...rightCats.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 10);

    const leftMax = leftSorted[0]?.[1].count ?? 1;
    const rightMax = rightSorted[0]?.[1].count ?? 1;

    const leftNodeList: FlavorNode[] = leftSorted.map(([label, { count }]) => ({
      label, count, color: getFlavorColor(label), norm: count / leftMax,
    }));
    const rightNodeList: FlavorNode[] = rightSorted.map(([label, { count }]) => ({
      label, count, color: getFlavorColor(label), norm: count / rightMax,
    }));

    const leftLabelIdx = new Map(leftSorted.map(([l], i) => [l, i]));
    const rightLabelIdx = new Map(rightSorted.map(([l], i) => [l, i]));
    const linkMap = new Map<string, { weight: number; compounds: string[] }>();

    for (const cid of shared) {
      const c = compoundMap.get(cid);
      if (!c) continue;
      const catsA = categorizeCompound(c).filter((cat) => leftLabelIdx.has(cat));
      const catsB = categorizeCompound(c).filter((cat) => rightLabelIdx.has(cat));
      for (const ca of catsA) {
        for (const cb of catsB) {
          const key = `${leftLabelIdx.get(ca)}→${rightLabelIdx.get(cb)}`;
          const e = linkMap.get(key) ?? { weight: 0, compounds: [] };
          e.weight++;
          if (e.compounds.length < 5) e.compounds.push(c.name);
          linkMap.set(key, e);
        }
      }
    }

    const rawLinks = [...linkMap.entries()].map(([key, { weight, compounds }]) => {
      const [s, t] = key.split('→').map(Number);
      return { sourceIdx: s, targetIdx: t, weight, norm: 0, compounds };
    });
    const maxW = Math.max(...rawLinks.map((l) => l.weight), 1);
    for (const l of rawLinks) l.norm = l.weight / maxW;

    const union = new Set([...compoundsA, ...compoundsB]);
    return {
      leftNodes: leftNodeList,
      rightNodes: rightNodeList,
      links: rawLinks,
      sharedCount: shared.length,
      totalA: compoundsA.size,
      totalB: compoundsB.size,
      overlapPct: union.size > 0 ? Math.round((shared.length / union.size) * 100) : 0,
    };
  }, [ingredientA, ingredientB, compoundMap]);

  // Layout
  const W = 370;
  const ROW_H = 48;
  const maxRows = Math.max(leftNodes.length, rightNodes.length, 3);
  const H = maxRows * ROW_H + 20;
  const LEFT_X = 100;
  const RIGHT_X = W - 100;
  const leftYOffset = (H - leftNodes.length * ROW_H) / 2;
  const rightYOffset = (H - rightNodes.length * ROW_H) / 2;
  const ly = (i: number) => leftYOffset + i * ROW_H + ROW_H / 2;
  const ry = (i: number) => rightYOffset + i * ROW_H + ROW_H / 2;

  // Which nodes are connected to hovered element
  const activeLeftIdxs = new Set<number>();
  const activeRightIdxs = new Set<number>();
  const activeLinkIdxs = new Set<number>();
  if (hoveredNode) {
    links.forEach((l, i) => {
      if (hoveredNode.side === 'left' && l.sourceIdx === hoveredNode.idx) {
        activeLinkIdxs.add(i); activeLeftIdxs.add(l.sourceIdx); activeRightIdxs.add(l.targetIdx);
      }
      if (hoveredNode.side === 'right' && l.targetIdx === hoveredNode.idx) {
        activeLinkIdxs.add(i); activeLeftIdxs.add(l.sourceIdx); activeRightIdxs.add(l.targetIdx);
      }
    });
  }
  if (hoveredLink !== null) {
    const l = links[hoveredLink];
    if (l) { activeLinkIdxs.add(hoveredLink); activeLeftIdxs.add(l.sourceIdx); activeRightIdxs.add(l.targetIdx); }
  }
  const hasHover = hoveredNode !== null || hoveredLink !== null;

  return (
    <div ref={containerRef} className="px-4 pb-6">
      {/* Back */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 mb-3 px-2 py-1 text-[11px] font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] rounded-lg hover:bg-[var(--hover-bg)] transition-colors"
      >
        <ArrowLeft size={13} />
        Back to pairings
      </button>

      {/* Hero header */}
      <div data-compare-header className="flex items-center gap-3 mb-1">
        <div className="flex-1 flex items-center gap-2.5 min-w-0">
          <img
            src={getIngredientImageUrl(ingredientA.name)} alt=""
            className="w-10 h-10 rounded-xl object-cover border-2 border-[var(--border-light)] shadow-sm"
          />
          <div className="min-w-0">
            <div className="text-[14px] font-bold text-[var(--fg)] truncate">{ingredientA.name}</div>
            <div className="text-[10px] text-[var(--fg-dim)]">{totalA} compounds</div>
          </div>
        </div>

        {/* Center overlap badge */}
        <div data-compare-badge className="shrink-0 w-16 h-16 rounded-full border-2 border-[var(--border)] flex flex-col items-center justify-center bg-[var(--bg)]">
          <div className="text-[18px] font-black leading-none text-[var(--fg)]">{overlapPct}%</div>
          <div className="text-[8px] font-bold text-[var(--fg-dim)] uppercase tracking-wider mt-0.5">overlap</div>
        </div>

        <div className="flex-1 flex items-center gap-2.5 min-w-0 justify-end">
          <div className="min-w-0 text-right">
            <div className="text-[14px] font-bold text-[var(--fg)] truncate">{ingredientB.name}</div>
            <div className="text-[10px] text-[var(--fg-dim)]">{totalB} compounds</div>
          </div>
          <img
            src={getIngredientImageUrl(ingredientB.name)} alt=""
            className="w-10 h-10 rounded-xl object-cover border-2 border-[var(--border-light)] shadow-sm"
          />
        </div>
      </div>

      {/* Shared compound pill */}
      <div className="text-center mb-4">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--hover-bg)] text-[10px] font-bold text-[var(--fg-muted)]">
          <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
          {sharedCount} shared compounds bridging {links.length} flavor pathways
        </span>
      </div>

      {/* Bipartite graph */}
      <div className="relative">
      <svg
        width="100%"
        viewBox={`0 0 ${W} ${H}`}
        className="select-none"
        style={{ minHeight: `${Math.max(H * 1.1, 400)}px` }}
      >
        {/* Links — rendered first (behind nodes) */}
        {links.map((link, i) => {
          const sy = ly(link.sourceIdx);
          const ty = ry(link.targetIdx);
          const isActive = activeLinkIdxs.has(i);
          const isDimmed = hasHover && !isActive;
          const sw = 1.5 + link.norm * 14;
          const sourceColor = leftNodes[link.sourceIdx]?.color ?? '#999';
          const targetColor = rightNodes[link.targetIdx]?.color ?? '#999';
          const gradId = `cg-${i}`;
          return (
            <g
              key={i}
              data-compare-link
              onMouseEnter={() => setHoveredLink(i)}
              onMouseLeave={() => setHoveredLink(null)}
              style={{ cursor: 'pointer' }}
            >
              <defs>
                <linearGradient id={gradId} x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0%" stopColor={sourceColor} stopOpacity={isActive ? 0.9 : 0.5} />
                  <stop offset="100%" stopColor={targetColor} stopOpacity={isActive ? 0.9 : 0.5} />
                </linearGradient>
              </defs>
              {/* Invisible fat hit area */}
              <path
                d={`M${LEFT_X + 14} ${sy} C${W / 2} ${sy}, ${W / 2} ${ty}, ${RIGHT_X - 14} ${ty}`}
                fill="none" stroke="transparent" strokeWidth={Math.max(sw + 8, 14)}
              />
              <path
                d={`M${LEFT_X + 14} ${sy} C${W / 2} ${sy}, ${W / 2} ${ty}, ${RIGHT_X - 14} ${ty}`}
                fill="none"
                stroke={`url(#${gradId})`}
                strokeWidth={isActive ? sw + 2 : sw}
                opacity={isDimmed ? 0.08 : isActive ? 1 : 0.35}
                strokeLinecap="round"
                style={{ transition: 'opacity 0.2s, stroke-width 0.2s' }}
              />
            </g>
          );
        })}

        {/* Left nodes */}
        {leftNodes.map((node, i) => {
          const y = ly(i);
          const r = 6 + node.norm * 14;
          const isActive = !hasHover || activeLeftIdxs.has(i);
          const isHovered = hoveredNode?.side === 'left' && hoveredNode.idx === i;
          return (
            <g
              key={`l-${i}`}
              data-left-node
              onMouseEnter={() => setHoveredNode({ side: 'left', idx: i })}
              onMouseLeave={() => setHoveredNode(null)}
              style={{ cursor: 'pointer' }}
            >
              {/* Glow on hover */}
              {isHovered && (
                <circle cx={LEFT_X} cy={y} r={r + 6} fill={node.color} opacity={0.15} />
              )}
              <circle
                cx={LEFT_X} cy={y} r={isHovered ? r + 2 : r}
                fill={node.color}
                opacity={isActive ? 0.9 : 0.15}
                style={{ transition: 'opacity 0.2s, r 0.2s' }}
              />
              {/* Count inside circle for large nodes */}
              {r > 12 && (
                <text
                  x={LEFT_X} y={y}
                  textAnchor="middle" dominantBaseline="central"
                  className="text-[8px] font-black fill-white pointer-events-none"
                >
                  {node.count}
                </text>
              )}
              <text
                x={LEFT_X - r - 6} y={y}
                textAnchor="end" dominantBaseline="central"
                className="text-[11px] font-bold pointer-events-none"
                fill="var(--fg)"
                opacity={isActive ? 1 : 0.25}
                style={{ transition: 'opacity 0.2s' }}
              >
                {node.label}
              </text>
              {/* Count badge for small nodes */}
              {r <= 12 && (
                <text
                  x={LEFT_X - r - 4} y={y + 12}
                  textAnchor="end" dominantBaseline="central"
                  className="text-[8px] font-medium pointer-events-none"
                  fill="var(--fg-dim)"
                  opacity={isActive ? 0.6 : 0.15}
                >
                  {node.count}
                </text>
              )}
            </g>
          );
        })}

        {/* Right nodes */}
        {rightNodes.map((node, i) => {
          const y = ry(i);
          const r = 6 + node.norm * 14;
          const isActive = !hasHover || activeRightIdxs.has(i);
          const isHovered = hoveredNode?.side === 'right' && hoveredNode.idx === i;
          return (
            <g
              key={`r-${i}`}
              data-right-node
              onMouseEnter={() => setHoveredNode({ side: 'right', idx: i })}
              onMouseLeave={() => setHoveredNode(null)}
              style={{ cursor: 'pointer' }}
            >
              {isHovered && (
                <circle cx={RIGHT_X} cy={y} r={r + 6} fill={node.color} opacity={0.15} />
              )}
              <circle
                cx={RIGHT_X} cy={y} r={isHovered ? r + 2 : r}
                fill={node.color}
                opacity={isActive ? 0.9 : 0.15}
                style={{ transition: 'opacity 0.2s, r 0.2s' }}
              />
              {r > 12 && (
                <text
                  x={RIGHT_X} y={y}
                  textAnchor="middle" dominantBaseline="central"
                  className="text-[8px] font-black fill-white pointer-events-none"
                >
                  {node.count}
                </text>
              )}
              <text
                x={RIGHT_X + r + 6} y={y}
                textAnchor="start" dominantBaseline="central"
                className="text-[11px] font-bold pointer-events-none"
                fill="var(--fg)"
                opacity={isActive ? 1 : 0.25}
                style={{ transition: 'opacity 0.2s' }}
              >
                {node.label}
              </text>
              {r <= 12 && (
                <text
                  x={RIGHT_X + r + 4} y={y + 12}
                  textAnchor="start" dominantBaseline="central"
                  className="text-[8px] font-medium pointer-events-none"
                  fill="var(--fg-dim)"
                  opacity={isActive ? 0.6 : 0.15}
                >
                  {node.count}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Link tooltip — HTML overlay, never clipped */}
      {hoveredLink !== null && links[hoveredLink] && (() => {
        const link = links[hoveredLink];
        const sy = ly(link.sourceIdx);
        const ty = ry(link.targetIdx);
        const midY = (Math.min(sy, ty) + Math.abs(ty - sy) / 2) / H * 100;
        return (
          <div
            className="absolute left-1/2 -translate-x-1/2 pointer-events-none z-50"
            style={{ top: `${midY}%` }}
          >
            <div className="px-3 py-1.5 rounded-lg bg-[var(--fg)] text-white text-[10px] font-medium text-center whitespace-nowrap shadow-xl">
              {link.compounds.slice(0, 3).join(', ')}{link.weight > 3 ? ` +${link.weight - 3} more` : ''}
              <div className="text-[8px] opacity-60 mt-0.5">{link.weight} shared compound{link.weight !== 1 ? 's' : ''}</div>
            </div>
          </div>
        );
      })()}
      </div>

      {/* Bottom legend */}
      <div className="mt-2 flex items-center justify-center gap-6 text-[9px] text-[var(--fg-dim)] font-medium">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[var(--fg)] opacity-30" />
          Circle = compound count
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-6 h-[3px] rounded-full bg-[var(--fg)] opacity-30" />
          Line = shared compounds
        </span>
      </div>
    </div>
  );
}
