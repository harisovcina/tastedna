import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { useFlavorStore } from '../../store/flavorStore';

const WIDTH = 600;
const HEIGHT = 600;
const RADIUS = 240;
const NODE_RADIUS = 8;

const CLUSTER_COLORS = [
  '#6366f1', '#f43f5e', '#10b981', '#f59e0b', '#3b82f6',
  '#8b5cf6', '#ec4899', '#14b8a6', '#ef4444', '#06b6d4',
  '#84cc16', '#f97316', '#a855f7',
];

export function ChordTest() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tooltip, setTooltip] = useState<{
    name: string;
    x: number;
    y: number;
  } | null>(null);
  const ingredients = useFlavorStore((s) => s.ingredients);
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);

  useEffect(() => {
    if (!svgRef.current || ingredients.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const g = svg
      .append('g')
      .attr('transform', `translate(${WIDTH / 2}, ${HEIGHT / 2})`);

    // Draw circles for each ingredient
    g.selectAll('circle')
      .data(ingredients)
      .join('circle')
      .attr('cx', (d) => {
        const angle = (d.chordPosition * Math.PI) / 180 - Math.PI / 2;
        return RADIUS * Math.cos(angle);
      })
      .attr('cy', (d) => {
        const angle = (d.chordPosition * Math.PI) / 180 - Math.PI / 2;
        return RADIUS * Math.sin(angle);
      })
      .attr('r', NODE_RADIUS)
      .attr('fill', (d) => CLUSTER_COLORS[d.clusterId % CLUSTER_COLORS.length])
      .attr('stroke', '#1f2937')
      .attr('stroke-width', 2)
      .style('cursor', 'pointer')
      .on('mouseenter', (event, d) => {
        const angle = (d.chordPosition * Math.PI) / 180 - Math.PI / 2;
        setTooltip({
          name: d.name,
          x: WIDTH / 2 + RADIUS * Math.cos(angle),
          y: WIDTH / 2 + RADIUS * Math.sin(angle) - 20,
        });
        d3.select(event.currentTarget)
          .transition()
          .duration(150)
          .attr('r', NODE_RADIUS * 1.5);
      })
      .on('mouseleave', (event) => {
        setTooltip(null);
        d3.select(event.currentTarget)
          .transition()
          .duration(150)
          .attr('r', NODE_RADIUS);
      })
      .on('click', (_event, d) => {
        console.log('Selected ingredient:', d);
        selectIngredient(d.id);
      });
  }, [ingredients, selectIngredient]);

  return (
    <div className="relative inline-block">
      <svg ref={svgRef} width={WIDTH} height={HEIGHT} />
      {tooltip && (
        <div
          className="absolute pointer-events-none bg-gray-800 text-white text-sm px-2 py-1 rounded shadow-lg"
          style={{
            left: tooltip.x,
            top: tooltip.y,
            transform: 'translate(-50%, -100%)',
          }}
        >
          {tooltip.name}
        </div>
      )}
    </div>
  );
}
