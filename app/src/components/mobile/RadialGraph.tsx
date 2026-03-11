import { useRef, useEffect, useMemo, useState } from 'react';
import * as d3 from 'd3';
import { ArrowLeft } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { pairingMatchesMode } from '../../utils/filterHelpers';
import type { Ingredient, Pairing } from '../../types/flavor';

interface Props {
  ingredientId: string;
  onSelectIngredient: (id: string) => void;
  onBack: () => void;
  onOpenDetail: (id: string) => void;
}

interface NodeDatum {
  ingredient: Ingredient;
  pairing: Pairing;
  angle: number;
  x: number;
  y: number;
}

export function RadialGraph({ ingredientId, onSelectIngredient, onBack, onOpenDetail }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ width: 0, height: 0 });

  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const pairingIndex = useFlavorStore((s) => s.pairingIndex);
  const activeFilters = useFlavorStore((s) => s.activeFilters);

  const center = ingredientMap.get(ingredientId);

  const connections = useMemo(() => {
    if (!center) return [];
    const ps = pairingIndex.get(ingredientId) || [];
    return ps
      .filter((p) => pairingMatchesMode(p, activeFilters))
      .map((p) => {
        const otherId = p.ingredientA === ingredientId ? p.ingredientB : p.ingredientA;
        const other = ingredientMap.get(otherId);
        if (!other) return null;
        return { ingredient: other, pairing: p };
      })
      .filter((x): x is { ingredient: Ingredient; pairing: Pairing } => x !== null)
      .sort((a, b) => b.pairing.overlapScore - a.pairing.overlapScore)
      .slice(0, 16);
  }, [center, ingredientId, pairingIndex, ingredientMap, activeFilters]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      setDims({ width, height });
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!svgRef.current || !center || dims.width === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const { width, height } = dims;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) / 2 - 60;

    const g = svg.append('g');

    const nodes: NodeDatum[] = connections.map((conn, i) => {
      const angle = (i / connections.length) * Math.PI * 2 - Math.PI / 2;
      return {
        ...conn,
        angle,
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      };
    });

    // Connection lines
    g.selectAll('line')
      .data(nodes)
      .join('line')
      .attr('x1', cx)
      .attr('y1', cy)
      .attr('x2', (d) => d.x)
      .attr('y2', (d) => d.y)
      .attr('stroke', (d) => groupColor(getFoodGroup(d.ingredient.category).groupId))
      .attr('stroke-width', (d) => 1 + d.pairing.overlapScore * 4)
      .attr('stroke-opacity', (d) => 0.2 + d.pairing.overlapScore * 0.5);

    // Outer nodes
    const nodeG = g.selectAll('g.node')
      .data(nodes)
      .join('g')
      .attr('class', 'node')
      .attr('transform', (d) => `translate(${d.x},${d.y})`)
      .style('cursor', 'pointer')
      .on('click', (_e, d) => onSelectIngredient(d.ingredient.id));

    nodeG.append('circle')
      .attr('r', 22)
      .attr('fill', (d) => groupColor(getFoodGroup(d.ingredient.category).groupId))
      .attr('fill-opacity', 0.15)
      .attr('stroke', (d) => groupColor(getFoodGroup(d.ingredient.category).groupId))
      .attr('stroke-width', 1.5);

    nodeG.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', 32)
      .attr('fill', '#374151')
      .attr('font-size', '10px')
      .attr('font-family', "'DM Sans', sans-serif")
      .attr('font-weight', '600')
      .text((d) => d.ingredient.name.length > 12 ? d.ingredient.name.slice(0, 11) + '...' : d.ingredient.name);

    nodeG.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', 1)
      .attr('fill', '#374151')
      .attr('font-size', '11px')
      .attr('font-family', "'DM Mono', monospace")
      .attr('font-weight', '700')
      .text((d) => d.ingredient.name[0]?.toUpperCase() ?? '');

    // Score labels on lines
    nodeG.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', 44)
      .attr('fill', '#9ca3af')
      .attr('font-size', '9px')
      .attr('font-family', "'DM Mono', monospace")
      .text((d) => `${Math.round(d.pairing.overlapScore * 100)}%`);

    // Center node
    const centerColor = groupColor(getFoodGroup(center.category).groupId);
    g.append('circle')
      .attr('cx', cx).attr('cy', cy)
      .attr('r', 35)
      .attr('fill', centerColor)
      .attr('fill-opacity', 0.2)
      .attr('stroke', centerColor)
      .attr('stroke-width', 2.5)
      .style('cursor', 'pointer')
      .on('click', () => onOpenDetail(center.id));

    g.append('text')
      .attr('x', cx).attr('y', cy)
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'central')
      .attr('fill', '#1a1a1a')
      .attr('font-size', '13px')
      .attr('font-family', "'DM Sans', sans-serif")
      .attr('font-weight', '700')
      .text(center.name.length > 10 ? center.name.slice(0, 9) + '...' : center.name);

    // Animate in
    g.attr('opacity', 0);
    g.transition().duration(400).attr('opacity', 1);

  }, [center, connections, dims, onSelectIngredient, onOpenDetail]);

  if (!center) return null;

  return (
    <div className="flex flex-col h-full bg-[var(--bg)]">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-light)] bg-white/80 backdrop-blur-sm">
        <button
          onClick={onBack}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--hover-bg)]"
        >
          <ArrowLeft size={18} className="text-[var(--fg-muted)]" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold text-[var(--fg)] truncate">{center.name}</div>
          <div className="text-[11px] text-[var(--fg-muted)]">{connections.length} connections</div>
        </div>
        <button
          onClick={() => onOpenDetail(center.id)}
          className="text-[11px] font-semibold text-[var(--fg-muted)] px-3 py-1.5 border border-[var(--border)] rounded-lg"
        >
          Details
        </button>
      </div>

      {/* Graph */}
      <div ref={containerRef} className="flex-1">
        <svg ref={svgRef} width={dims.width} height={dims.height} />
      </div>
    </div>
  );
}
