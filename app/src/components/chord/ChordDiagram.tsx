import { useEffect, useRef, useMemo } from 'react';
import * as d3 from 'd3';
import type { Ingredient, PairingIndexEntry, ActiveFilters } from '../../types/flavor';
import { groupColor, chordColor, dimmedColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { pairingMatchesMode } from '../../utils/filterHelpers';
import { useFlavorStore } from '../../store/flavorStore';

interface Props {
  ingredients: Ingredient[];
  pairings: PairingIndexEntry[];
  width: number;
  height: number;
  chordThreshold: number;
  selectedIngredients: Set<string>;
  hoveredIngredient: string | null;
  selectedCompound: string | null;
  compoundToIngredients: Map<string, Set<string>>;
  activeFilters: ActiveFilters;
  filteredIngredientIds: Set<string> | null;
  panelOpen?: boolean;
  onBackgroundClick?: () => void;
  onZoomChange?: (k: number) => void;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}

interface ArcDatum {
  ingredient: Ingredient;
  startAngle: number;
  endAngle: number;
  index: number;
  pairingCount: number;
}

export function ChordDiagram({
  ingredients,
  pairings,
  width,
  height,
  chordThreshold,
  selectedIngredients,
  selectedCompound,
  compoundToIngredients,
  activeFilters,
  filteredIngredientIds,
  panelOpen = false,
  onBackgroundClick,
  onZoomChange,
  onHover,
  onSelect,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const savedTransform = useRef(d3.zoomIdentity);
  const prevSelectionKey = useRef('');
  const zoomOutOnClear = useRef(false);
  const initialAnimDone = useRef(false);
  const animFrameRef = useRef(0);
  const setIntroAnimDone = useFlavorStore((s) => s.setIntroAnimDone);

  const { arcs, idToArc, minPairings, maxPairings } = useMemo(() => {
    const sorted = [...ingredients].sort((a, b) => {
      const ga = getFoodGroup(a.category).groupId;
      const gb = getFoodGroup(b.category).groupId;
      if (ga !== gb) return ga - gb;
      return a.name.localeCompare(b.name);
    });

    const n = sorted.length;
    if (n === 0) return { arcs: [] as ArcDatum[], idToArc: new Map<string, ArcDatum>(), minPairings: 0, maxPairings: 0 };

    const pairingCounts = new Map<string, number>();
    for (const p of pairings) {
      pairingCounts.set(p.a, (pairingCounts.get(p.a) || 0) + 1);
      pairingCounts.set(p.b, (pairingCounts.get(p.b) || 0) + 1);
    }

    const counts = sorted.map((ing) => pairingCounts.get(ing.id) || 0);
    const minP = Math.min(...counts);
    const maxP = Math.max(...counts);

    const uniformWidth = 0.008;
    const clusterGap = 0.06;
    const padAngle = 0.003;

    const groupBreaks = new Set<number>();
    for (let i = 1; i < sorted.length; i++) {
      if (getFoodGroup(sorted[i].category).groupId !== getFoodGroup(sorted[i - 1].category).groupId) {
        groupBreaks.add(i);
      }
    }

    const totalNeeded = n * uniformWidth + (n - 1) * padAngle + groupBreaks.size * clusterGap;
    const scale = (2 * Math.PI) / totalNeeded;

    const resultArcs: ArcDatum[] = [];
    const resultMap = new Map<string, ArcDatum>();
    let angle = 0;

    for (let i = 0; i < n; i++) {
      if (groupBreaks.has(i)) angle += clusterGap * scale;
      const arcWidth = uniformWidth * scale;
      const datum: ArcDatum = {
        ingredient: sorted[i],
        startAngle: angle,
        endAngle: angle + arcWidth,
        index: i,
        pairingCount: counts[i],
      };
      resultArcs.push(datum);
      resultMap.set(sorted[i].id, datum);
      angle += arcWidth + padAngle * scale;
    }

    return { arcs: resultArcs, idToArc: resultMap, minPairings: minP, maxPairings: maxP };
  }, [ingredients, pairings]);

  useEffect(() => {
    if (!svgRef.current || arcs.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const size = Math.min(width, height);
    const outerRadius = size / 2 - 70;
    const minThickness = 6;
    const maxThickness = 28;
    const ribbonRadius = outerRadius - maxThickness;
    const labelRadius = outerRadius + 6;
    const baseFontSize = 10;

    const arcInnerRadius = (d: ArcDatum) => {
      const t = maxPairings > minPairings
        ? (d.pairingCount - minPairings) / (maxPairings - minPairings)
        : 0.5;
      const thickness = minThickness + t * (maxThickness - minThickness);
      return outerRadius - thickness;
    };

    const zoomG = svg.append('g');
    const g = zoomG.append('g').attr('transform', `translate(${width / 2}, ${height / 2})`);

    // --- Base state (selection + filters, NO hover) ---
    const hasSelection = selectedIngredients.size > 0;
    const hasCompoundSelect = selectedCompound !== null;
    const hasFilters = filteredIngredientIds !== null;

    const selectionIds = new Set<string>(selectedIngredients);

    const compoundHighlightIds = hasCompoundSelect
      ? compoundToIngredients.get(selectedCompound!) ?? new Set<string>()
      : new Set<string>();

    const selectionConnected = new Set<string>();
    const selectionPairingKeys = new Set<string>();
    if (selectionIds.size > 0) {
      for (const p of pairings) {
        if (selectionIds.has(p.a) || selectionIds.has(p.b)) {
          selectionPairingKeys.add(`${p.a}-${p.b}`);
          selectionConnected.add(p.a);
          selectionConnected.add(p.b);
        }
      }
    }

    const k = savedTransform.current.k;

    // Base visual state functions (no hover)
    const baseDimmed = (id: string): boolean => {
      if (hasCompoundSelect) return !compoundHighlightIds.has(id);
      if (hasSelection) return !selectionIds.has(id) && !selectionConnected.has(id);
      if (hasFilters) return !filteredIngredientIds!.has(id);
      return false;
    };

    const baseHighlighted = (id: string): boolean => {
      if (hasCompoundSelect) return compoundHighlightIds.has(id);
      return selectionIds.has(id);
    };

    const baseArcFill = (d: ArcDatum): string => {
      const color = groupColor(getFoodGroup(d.ingredient.category).groupId);
      if (baseDimmed(d.ingredient.id)) return dimmedColor(color, 0.18);
      return color;
    };

    // Mode colors
    const modeChordFill = (p: PairingIndexEntry) => {
      const mode = activeFilters.connectionMode;
      if (mode === 'harmony') {
        return d3.interpolateRgb('#f2cc8f', '#e07a5f')(Math.min(1, p.s / 0.5));
      }
      if (mode === 'contrast') return '#264653';
      if (mode === 'bridge') return '#81b29a';
      if (mode === 'aroma') return '#c084fc';
      const colorA = groupColor(getFoodGroup(idToArc.get(p.a)?.ingredient.category ?? '').groupId);
      const colorB = groupColor(getFoodGroup(idToArc.get(p.b)?.ingredient.category ?? '').groupId);
      return chordColor(colorA, colorB);
    };

    // Arc generators
    const arcGen = d3
      .arc<ArcDatum>()
      .innerRadius((d) => arcInnerRadius(d))
      .outerRadius(outerRadius)
      .startAngle((d) => d.startAngle)
      .endAngle((d) => d.endAngle);

    const isEntrance = !initialAnimDone.current;

    const flatArcGen = d3
      .arc<ArcDatum>()
      .innerRadius(outerRadius)
      .outerRadius(outerRadius)
      .startAngle((d) => d.startAngle)
      .endAngle((d) => d.endAngle);

    // --- Render arcs ---
    g.append('g')
      .attr('class', 'arcs')
      .selectAll('path')
      .data(arcs)
      .join('path')
      .attr('d', (d) => (isEntrance ? flatArcGen(d) : arcGen(d)) || '')
      .attr('fill', (d) => baseArcFill(d))
      .attr('fill-opacity', isEntrance ? 0 : 0.85)
      .attr('stroke', (d) => baseHighlighted(d.ingredient.id) ? '#1a1a1a' : '#6b7280')
      .attr('stroke-width', (d) => (baseHighlighted(d.ingredient.id) ? 2 : 0.5) / k)
      .attr('stroke-opacity', isEntrance ? 0 : 1)
      .style('cursor', 'pointer');

    // --- Base ribbons ---
    let basePairings: PairingIndexEntry[];

    if (hasCompoundSelect) {
      basePairings = pairings.filter((p) =>
        compoundHighlightIds.has(p.a) && compoundHighlightIds.has(p.b)
      );
    } else if (hasSelection) {
      basePairings = pairings.filter((p) =>
        selectionPairingKeys.has(`${p.a}-${p.b}`) &&
        pairingMatchesMode(p, activeFilters)
      );
    } else {
      basePairings = pairings.filter((p) => {
        if (!pairingMatchesMode(p, activeFilters)) return false;
        if (hasFilters && (!filteredIngredientIds!.has(p.a) || !filteredIngredientIds!.has(p.b))) return false;
        if (activeFilters.connectionMode === 'all') return p.s >= chordThreshold;
        return true;
      });
    }

    const cappedBasePairings = [...basePairings]
      .sort((a, b) => b.overlapScore - a.overlapScore)
      .slice(0, 400);

    const ribbon = d3.ribbon().radius(ribbonRadius);
    const mode = activeFilters.connectionMode;

    const baseRibbonOpacity = (p: PairingIndexEntry) => {
      if (hasCompoundSelect) return 0.25;
      if (hasSelection) return 0.15 + p.s * 0.6;
      return 0.05 + p.s * 0.3;
    };

    g.append('g')
      .attr('class', 'ribbons')
      .selectAll('path')
      .data(cappedBasePairings)
      .join('path')
      .attr('d', (p) => {
        const arcA = idToArc.get(p.a);
        const arcB = idToArc.get(p.b);
        if (!arcA || !arcB) return null;
        return ribbon({
          source: { startAngle: arcA.startAngle, endAngle: arcA.endAngle },
          target: { startAngle: arcB.startAngle, endAngle: arcB.endAngle },
        } as d3.RibbonSubgroup);
      })
      .attr('fill', (p) => modeChordFill(p))
      .attr('fill-opacity', (p) => isEntrance ? 0 : baseRibbonOpacity(p))
      .attr('stroke', (p) => {
        if (mode === 'bridge') return '#81b29a';
        return p.n < 5 ? '#ccc' : 'none';
      })
      .attr('stroke-width', () => 0.5 / k)
      .attr('stroke-opacity', isEntrance ? 0 : 1)
      .attr('stroke-dasharray', () => mode === 'bridge' ? '3,3' : 'none');

    // Compound highlight label in center
    if (hasCompoundSelect) {
      g.append('text')
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'central')
        .attr('fill', '#374151')
        .attr('font-size', `${14 / k}px`)
        .attr('font-family', "'DM Mono', monospace")
        .attr('font-weight', '600')
        .text(`${compoundHighlightIds.size} ingredients share this compound`);
    }

    // Cuisine indicators
    const indicatorRadius = outerRadius + 2;
    g.append('g')
      .attr('class', 'cuisine-indicators')
      .selectAll('circle')
      .data(arcs.filter((d) => d.ingredient.cuisines.length > 0))
      .join('circle')
      .attr('cx', (d) => {
        const a = (d.startAngle + d.endAngle) / 2 - Math.PI / 2;
        return indicatorRadius * Math.cos(a);
      })
      .attr('cy', (d) => {
        const a = (d.startAngle + d.endAngle) / 2 - Math.PI / 2;
        return indicatorRadius * Math.sin(a);
      })
      .attr('r', 1.5 / k)
      .attr('fill', '#6b7280')
      .attr('opacity', (d) => isEntrance ? 0 : (baseDimmed(d.ingredient.id) ? 0.1 : 0.6));

    // Labels
    g.append('g')
      .attr('class', 'labels')
      .selectAll('text')
      .data(arcs)
      .join('text')
      .each(function (d) {
        const span = d.endAngle - d.startAngle;
        const isActive = baseHighlighted(d.ingredient.id);
        const isConnected = selectionConnected.has(d.ingredient.id);
        const isCompoundHit = compoundHighlightIds.has(d.ingredient.id);
        const showByDefault = span >= 0.035;
        const showLabel =
          k >= 2.25 ||
          isActive ||
          isCompoundHit ||
          (isConnected && hasSelection) ||
          showByDefault;

        const angle = (d.startAngle + d.endAngle) / 2;
        const flip = angle > Math.PI;
        const fontSize = (isActive || isCompoundHit ? 12 : baseFontSize) / k;
        const dimmed = baseDimmed(d.ingredient.id);

        d3.select(this)
          .attr('visibility', showLabel ? 'visible' : 'hidden')
          .attr('data-default-visible', showByDefault ? 'true' : 'false')
          .attr(
            'transform',
            `rotate(${(angle * 180) / Math.PI - 90}) translate(${labelRadius},0)${flip ? ' rotate(180)' : ''}`
          )
          .attr('text-anchor', flip ? 'end' : 'start')
          .attr('dominant-baseline', 'central')
          .attr('fill', dimmed ? '#d1d5db' : isActive ? '#1a1a1a' : isConnected || isCompoundHit ? '#4b5563' : '#6b7280')
          .attr('font-size', `${fontSize}px`)
          .attr('font-family', "'DM Mono', monospace")
          .attr('font-weight', isActive || isCompoundHit ? '700' : '400')
          .attr('opacity', isEntrance ? 0 : 1)
          .text(d.ingredient.name);
      });

    // --- Hover handlers (imperative D3, no React re-render) ---
    const applyHover = (hoveredId: string) => {
      const hoverConnected = new Set<string>([hoveredId]);
      const hoverPairings: PairingIndexEntry[] = [];
      for (const p of pairings) {
        if (p.a === hoveredId || p.b === hoveredId) {
          hoverConnected.add(p.a);
          hoverConnected.add(p.b);
          if (pairingMatchesMode(p, activeFilters)) {
            hoverPairings.push(p);
          }
        }
      }

      const curK = savedTransform.current.k;

      // Dim arcs
      g.selectAll<SVGPathElement, ArcDatum>('.arcs path')
        .attr('fill', (ad) => {
          const color = groupColor(getFoodGroup(ad.ingredient.category).groupId);
          if (!hoverConnected.has(ad.ingredient.id)) return dimmedColor(color, 0.18);
          return color;
        })
        .attr('stroke', (ad) => ad.ingredient.id === hoveredId ? '#1a1a1a' : '#6b7280')
        .attr('stroke-width', (ad) => (ad.ingredient.id === hoveredId ? 2 : 0.5) / curK);

      // Hide base ribbons, show hover ribbons
      g.select('.ribbons').attr('opacity', 0);
      g.select('.hover-ribbons').remove();

      const topHoverPairings = [...hoverPairings]
        .sort((a, b) => b.overlapScore - a.overlapScore)
        .slice(0, 200);

      g.append('g')
        .attr('class', 'hover-ribbons')
        .selectAll('path')
        .data(topHoverPairings)
        .join('path')
        .attr('d', (p) => {
          const arcA = idToArc.get(p.a);
          const arcB = idToArc.get(p.b);
          if (!arcA || !arcB) return null;
          return ribbon({
            source: { startAngle: arcA.startAngle, endAngle: arcA.endAngle },
            target: { startAngle: arcB.startAngle, endAngle: arcB.endAngle },
          } as d3.RibbonSubgroup);
        })
        .attr('fill', (p) => modeChordFill(p))
        .attr('fill-opacity', (p) => 0.15 + p.s * 0.6)
        .attr('stroke', 'none');

      // Update labels — when zoomed out, only show the hovered ingredient name
      g.selectAll<SVGTextElement, ArcDatum>('.labels text')
        .attr('visibility', (ad) => {
          if (ad.ingredient.id === hoveredId) return 'visible';
          if (curK >= 2 && hoverConnected.has(ad.ingredient.id)) return 'visible';
          return 'hidden';
        })
        .attr('fill', (ad) => {
          if (ad.ingredient.id === hoveredId) return '#1a1a1a';
          if (hoverConnected.has(ad.ingredient.id)) return '#4b5563';
          return '#d1d5db';
        })
        .attr('font-weight', (ad) => ad.ingredient.id === hoveredId ? '700' : '400')
        .attr('font-size', (ad) => ((ad.ingredient.id === hoveredId ? 12 : baseFontSize) / curK) + 'px');

      // Cuisine indicators
      g.selectAll<SVGCircleElement, ArcDatum>('.cuisine-indicators circle')
        .attr('opacity', (ad) => hoverConnected.has(ad.ingredient.id) ? 0.6 : 0.1);
    };

    const clearHover = () => {
      const curK = savedTransform.current.k;

      // Restore arcs to base state
      g.selectAll<SVGPathElement, ArcDatum>('.arcs path')
        .attr('fill', (ad) => baseArcFill(ad))
        .attr('stroke', (ad) => baseHighlighted(ad.ingredient.id) ? '#1a1a1a' : '#6b7280')
        .attr('stroke-width', (ad) => (baseHighlighted(ad.ingredient.id) ? 2 : 0.5) / curK);

      // Restore ribbons
      g.select('.hover-ribbons').remove();
      g.select('.ribbons').attr('opacity', 1);

      // Restore labels
      g.selectAll<SVGTextElement, ArcDatum>('.labels text')
        .each(function (ad) {
          const isActive = baseHighlighted(ad.ingredient.id);
          const isConnected = selectionConnected.has(ad.ingredient.id);
          const isCompoundHit = compoundHighlightIds.has(ad.ingredient.id);
          const showByDefault = d3.select(this).attr('data-default-visible') === 'true';
          const showLabel = curK >= 1.5 || isActive || isCompoundHit || (isConnected && hasSelection) || showByDefault;
          const dimmed = baseDimmed(ad.ingredient.id);

          d3.select(this)
            .attr('visibility', showLabel ? 'visible' : 'hidden')
            .attr('fill', dimmed ? '#d1d5db' : isActive ? '#1a1a1a' : isConnected || isCompoundHit ? '#4b5563' : '#6b7280')
            .attr('font-weight', isActive || isCompoundHit ? '700' : '400')
            .attr('font-size', ((isActive || isCompoundHit ? 12 : baseFontSize) / curK) + 'px');
        });

      // Restore cuisine indicators
      g.selectAll<SVGCircleElement, ArcDatum>('.cuisine-indicators circle')
        .attr('opacity', (ad) => baseDimmed(ad.ingredient.id) ? 0.1 : 0.6);
    };

    // --- Attach event handlers ---
    g.selectAll<SVGPathElement, ArcDatum>('.arcs path')
      .on('mouseenter', (_event, d) => {
        onHover(d.ingredient.id);
        applyHover(d.ingredient.id);
      })
      .on('mouseleave', () => {
        onHover(null);
        clearHover();
      })
      .on('click', (_event, d) => onSelect(d.ingredient.id));

    // Labels: clickable + hoverable (same behavior as arcs)
    g.selectAll<SVGTextElement, ArcDatum>('.labels text')
      .style('cursor', 'pointer')
      .on('mouseenter', (_event, d) => {
        onHover(d.ingredient.id);
        applyHover(d.ingredient.id);
      })
      .on('mouseleave', () => {
        onHover(null);
        clearHover();
      })
      .on('click', (_event, d) => onSelect(d.ingredient.id));

    // Safety net: clear hover when mouse leaves the SVG entirely
    svg.on('mouseleave.hover', () => {
      onHover(null);
      clearHover();
    });

    // --- Group labels ---
    const groups = new Map<number, { start: number; end: number; label: string }>();
    for (const arc of arcs) {
      const fg = getFoodGroup(arc.ingredient.category);
      const existing = groups.get(fg.groupId);
      if (!existing) {
        groups.set(fg.groupId, { start: arc.startAngle, end: arc.endAngle, label: fg.groupName });
      } else {
        existing.end = arc.endAngle;
      }
    }

    // --- Zoom ---
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 8])
      .on('zoom', (event) => {
        const t = event.transform;
        savedTransform.current = t;
        zoomG.attr('transform', t.toString());

        const zk = t.k;
        g.selectAll('.labels text')
          .attr('font-size', function () {
            const isActive = d3.select(this).attr('font-weight') === '700';
            return `${(isActive ? 12 : baseFontSize) / zk}px`;
          })
          .attr('visibility', function () {
            if (zk >= 2.25) return 'visible';
            return d3.select(this).attr('data-default-visible') === 'true' ? 'visible' : 'hidden';
          });
        g.selectAll('.group-labels text').attr('font-size', `${12 / zk}px`);
        g.selectAll('.arcs path').attr('stroke-width', function () {
          const sw = d3.select(this).attr('stroke') === '#1a1a1a' ? 2 : 0.5;
          return sw / zk;
        });
        g.selectAll('.cuisine-indicators circle').attr('r', 1.5 / zk);
        g.selectAll('.ribbons path').each(function () {
          const el = d3.select(this);
          const sw = parseFloat(el.attr('stroke-width'));
          if (sw > 0) el.attr('stroke-width', 0.5 / zk);
        });
        onZoomChange?.(zk);
      });

    svg.call(zoom);

    // Grab cursor for pan affordance
    svg.style('cursor', 'grab')
      .on('mousedown.cursor', function () { d3.select(this).style('cursor', 'grabbing'); })
      .on('mouseup.cursor', function () { d3.select(this).style('cursor', 'grab'); });

    // Click on empty background → zoom out + clear selection
    svg.on('click.background', function (event) {
      if (event.target === this) {
        if (selectedIngredients.size > 0) {
          zoomOutOnClear.current = true;
          onBackgroundClick?.();
        } else if (savedTransform.current.k !== 1) {
          svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity);
        }
      }
    });

    const groupLabelRadius = outerRadius + 45;
    g.append('g')
      .attr('class', 'group-labels')
      .selectAll('text')
      .data(Array.from(groups.entries()))
      .join('text')
      .each(function ([, info]) {
        const span = info.end - info.start;
        if (span < 0.12) {
          d3.select(this).remove();
          return;
        }
        const angle = (info.start + info.end) / 2;
        const flip = angle > Math.PI;
        d3.select(this)
          .attr(
            'transform',
            `rotate(${(angle * 180) / Math.PI - 90}) translate(${groupLabelRadius},0)${flip ? ' rotate(180)' : ''}`
          )
          .attr('text-anchor', flip ? 'end' : 'start')
          .attr('dominant-baseline', 'central')
          .attr('fill', '#6b7280')
          .attr('font-size', `${12 / k}px`)
          .attr('font-family', "'DM Sans', sans-serif")
          .attr('font-weight', '600')
          .attr('letter-spacing', '0.06em')
          .style('cursor', 'pointer')
          .on('click', () => {
            const mid = angle - Math.PI / 2;
            const px = outerRadius * Math.cos(mid);
            const py = outerRadius * Math.sin(mid);
            const zoomScale = 2.5;
            const panelOffset = panelOpen ? 200 : 0;
            const viewCx = width / 2 - panelOffset;
            const viewCy = height / 2;
            const tx = viewCx - zoomScale * (width / 2 + px);
            const ty = viewCy - zoomScale * (height / 2 + py);
            const targetTransform = d3.zoomIdentity.translate(tx, ty).scale(zoomScale);
            svg.transition().duration(600).call(zoom.transform, targetTransform);
          })
          .attr('opacity', isEntrance ? 0 : 1)
          .text(info.label);
      });

    // ── Entrance animation (first render only) ──
    // Uses rAF so the animation survives React StrictMode's effect double-fire.
    // Respects prefers-reduced-motion for accessibility.
    if (isEntrance) {
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) {
        initialAnimDone.current = true;
        // Snap to final state instantly
        g.selectAll('.arcs path').attr('d', (d: ArcDatum) => arcGen(d) || '').attr('fill-opacity', 0.85).attr('stroke-opacity', 1);
        g.selectAll('.ribbons path').attr('fill-opacity', (p: PairingIndexEntry) => baseRibbonOpacity(p)).attr('stroke-opacity', 1);
        g.selectAll('.labels text').attr('opacity', 1);
        g.selectAll('.cuisine-indicators circle').attr('opacity', (d: ArcDatum) => baseDimmed(d.ingredient.id) ? 0.1 : 0.6);
        g.selectAll('.group-labels text').attr('opacity', 1);
        setIntroAnimDone();
      }

      animFrameRef.current = requestAnimationFrame(() => {
        if (prefersReducedMotion) return;
        initialAnimDone.current = true;

        const n = arcs.length;
        const staggerSpan = 750; // wave sweep duration

        // Whole diagram: subtle scale-up from center
        g.attr('transform', `translate(${width / 2}, ${height / 2}) scale(0.88)`)
          .transition()
          .duration(1700)
          .ease(d3.easeCubicOut)
          .attr('transform', `translate(${width / 2}, ${height / 2}) scale(1)`);

        // Arcs: grow from zero thickness with staggered wave + overshoot
        g.selectAll<SVGPathElement, ArcDatum>('.arcs path')
          .transition()
          .delay((d) => 100 + (d.index / n) * staggerSpan)
          .duration(1000)
          .ease(d3.easeBackOut.overshoot(0.6))
          .attr('fill-opacity', 0.85)
          .attr('stroke-opacity', 1)
          .attrTween('d', (d) => {
            const interp = d3.interpolateNumber(outerRadius, arcInnerRadius(d));
            return (t: number) =>
              d3.arc<ArcDatum>()
                .innerRadius(interp(t))
                .outerRadius(outerRadius)
                .startAngle(d.startAngle)
                .endAngle(d.endAngle)(d) || '';
          });

        // Ribbons: fade in after arc wave is well underway
        g.selectAll<SVGPathElement, PairingIndexEntry>('.ribbons path')
          .transition()
          .delay(900)
          .duration(800)
          .ease(d3.easeCubicOut)
          .attr('fill-opacity', (p) => baseRibbonOpacity(p))
          .attr('stroke-opacity', 1);

        // Labels: fade in
        g.selectAll('.labels text')
          .transition()
          .delay(1100)
          .duration(600)
          .ease(d3.easeCubicOut)
          .attr('opacity', 1);

        // Cuisine indicators: fade in
        g.selectAll<SVGCircleElement, ArcDatum>('.cuisine-indicators circle')
          .transition()
          .delay(1000)
          .duration(500)
          .ease(d3.easeCubicOut)
          .attr('opacity', (d) => baseDimmed(d.ingredient.id) ? 0.1 : 0.6);

        // Group labels: fade in last
        g.selectAll('.group-labels text')
          .transition()
          .delay(1400)
          .duration(500)
          .ease(d3.easeCubicOut)
          .attr('opacity', 1)
          .on('end', function (_d, i) {
            // Signal completion on the last group label
            if (i === g.selectAll('.group-labels text').size() - 1) {
              setIntroAnimDone();
            }
          });

        // Fallback: if no group labels, signal after ribbons
        if (g.selectAll('.group-labels text').size() === 0) {
          setTimeout(setIntroAnimDone, 2100);
        }
      });
    }

    // Zoom transitions on selection change
    const selectionKey = [...selectedIngredients].sort().join(',') + (panelOpen ? '|P' : '') + (selectedCompound ?? '');
    const selectionChanged = selectionKey !== prevSelectionKey.current;
    prevSelectionKey.current = selectionKey;

    if (selectionChanged) {
      // Interrupt any in-progress zoom transition to prevent race conditions
      svg.interrupt();
      if (selectedIngredients.size > 0) {
        const firstSelected = selectedIngredients.values().next().value;
        const selectedArc = firstSelected ? idToArc.get(firstSelected) : undefined;

        if (selectedArc) {
          const fixedScale = 3.5;
          const mid = (selectedArc.startAngle + selectedArc.endAngle) / 2 - Math.PI / 2;
          const px = outerRadius * Math.cos(mid);
          const py = outerRadius * Math.sin(mid);
          const panelOffset = panelOpen ? 200 : 0;
          const viewCx = width / 2 - panelOffset;
          const viewCy = height / 2;
          const tx = viewCx - fixedScale * (width / 2 + px);
          const ty = viewCy - fixedScale * (height / 2 + py);
          const targetTransform = d3.zoomIdentity.translate(tx, ty).scale(fixedScale);
          svg.transition().duration(600).call(zoom.transform, targetTransform);
        }
      } else if (zoomOutOnClear.current) {
        zoomOutOnClear.current = false;
        svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity);
      } else {
        svg.call(zoom.transform, savedTransform.current);
      }
    } else {
      svg.call(zoom.transform, savedTransform.current);
    }

    svg.on('dblclick.zoom', () => {
      svg.transition().duration(500).call(zoom.transform, d3.zoomIdentity);
    });

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      // Clean up D3 event listeners to prevent memory leaks
      svg.on('.zoom', null);
      svg.on('.hover', null);
      svg.on('.background', null);
      svg.on('.cursor', null);
      g.selectAll('.arcs path').on('mouseenter', null).on('mouseleave', null).on('click', null);
      g.selectAll('.labels text').on('mouseenter', null).on('mouseleave', null).on('click', null);
      g.selectAll('.group-labels text').on('click', null);
    };
  }, [
    arcs, idToArc, pairings, width, height, chordThreshold,
    selectedIngredients, selectedCompound,
    compoundToIngredients, activeFilters, filteredIngredientIds,
    panelOpen, onBackgroundClick, onZoomChange, onHover, onSelect, minPairings, maxPairings,
  ]);

  return <svg ref={svgRef} width={width} height={height} />;
}
