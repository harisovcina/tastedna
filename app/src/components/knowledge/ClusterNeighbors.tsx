import { useRef, useMemo } from 'react';
import type { Ingredient } from '../../types/flavor';
import { useFlavorStore } from '../../store/flavorStore';

interface Props {
  ingredient: Ingredient;
  onNavigate?: (id: string) => void;
}

export function ClusterNeighbors({ ingredient, onNavigate }: Props) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const ingredients = useFlavorStore((s) => s.ingredients);

  // Find same-cluster ingredients and compute overlap scores
  const neighbors = useMemo(() => {
    const sameCluster = ingredients.filter(
      (i) => i.clusterId === ingredient.clusterId && i.id !== ingredient.id
    );

    const selfCompounds = new Set(ingredient.compoundIds);

    const scored = sameCluster.map((other) => {
      const otherCompounds = new Set(other.compoundIds);
      let shared = 0;
      for (const cid of selfCompounds) {
        if (otherCompounds.has(cid)) shared++;
      }
      const union = new Set([...ingredient.compoundIds, ...other.compoundIds]).size;
      const overlapScore = union > 0 ? shared / union : 0;
      return { ingredient: other, overlapScore, sharedCount: shared };
    });

    scored.sort((a, b) => b.overlapScore - a.overlapScore);
    return scored.slice(0, 18);
  }, [ingredient, ingredients]);

  const maxScore = neighbors.length > 0 ? neighbors[0].overlapScore : 1;

  return (
    <div ref={sectionRef} data-reveal-section className="px-8 py-6">
      <h3 data-section-header className="text-lg font-bold text-[var(--fg)] mb-1">
        Cluster Neighbors
      </h3>
      <p data-section-header className="text-sm text-[var(--fg-muted)] mb-6">
        Ingredients in the same flavor cluster ({ingredient.clusterLabel?.split('(')[0].trim() ?? 'Unknown'})
      </p>

      {neighbors.length === 0 ? (
        <div className="text-center py-8 text-[var(--fg-dim)] text-sm border border-dashed border-[var(--border-light)] rounded-xl">
          No cluster neighbors found
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {neighbors.map(({ ingredient: other, overlapScore, sharedCount }) => (
            <div
              key={other.id}
              data-stagger-item
              className={`bg-[var(--bg)] border border-[var(--border-light)] rounded-xl p-3 hover:border-[var(--border)] transition-colors ${onNavigate ? 'cursor-pointer' : ''}`}
              onClick={onNavigate ? () => onNavigate(other.id) : undefined}
            >
              <div className="text-sm font-semibold text-[var(--fg)] truncate">
                {other.name}
              </div>
              <div className="text-[10px] text-[var(--fg-muted)] mt-0.5">
                {other.category}
              </div>

              {/* Overlap bar */}
              <div className="mt-2 h-1 w-full bg-[var(--border-light)] rounded-full overflow-hidden">
                <div
                  data-animate-bar
                  className="h-full rounded-full"
                  style={{
                    width: `${maxScore > 0 ? (overlapScore / maxScore) * 100 : 0}%`,
                    backgroundColor: '#374151',
                  }}
                />
              </div>

              {/* Score + shared count */}
              <div className="mt-1.5 flex items-center justify-between">
                <span
                  className="text-xs font-bold text-[var(--fg)] tabular-nums"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {Math.round(overlapScore * 100)}%
                </span>
                <span
                  className="text-[10px] text-[var(--fg-muted)] tabular-nums"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {sharedCount} shared
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
