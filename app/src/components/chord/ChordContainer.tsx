import { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { X, ZoomIn, Hand, RotateCcw } from 'lucide-react';
import { ChordDiagram } from './ChordDiagram';
import { useFlavorStore } from '../../store/flavorStore';
import { ingredientMatchesFilters } from '../../utils/filterHelpers';

interface ChordContainerProps {
  panelOpen?: boolean;
  onBackgroundClick?: () => void;
}

export function ChordContainer({ panelOpen = false, onBackgroundClick }: ChordContainerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ width: 0, height: 0 });
  const [ready, setReady] = useState(false);
  const ingredients = useFlavorStore((s) => s.ingredients);
  const pairings = useFlavorStore((s) => s.pairingIndex);
  const selectedIngredients = useFlavorStore((s) => s.selectedIngredients);
  const selectedCompound = useFlavorStore((s) => s.selectedCompound);
  const activeFilters = useFlavorStore((s) => s.activeFilters);
  const tasteScores = useFlavorStore((s) => s.tasteScores);
  const clearFilters = useFlavorStore((s) => s.clearFilters);
  const setHoveredIngredient = useFlavorStore((s) => s.setHoveredIngredient);
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);

  const onHover = useCallback(
    (id: string | null) => setHoveredIngredient(id),
    [setHoveredIngredient]
  );

  const onSelect = useCallback(
    (id: string) => selectIngredient(id),
    [selectIngredient]
  );

  const zoomLevelRef = useRef<HTMLSpanElement>(null);
  const handleZoomChange = useCallback((k: number) => {
    if (zoomLevelRef.current) {
      zoomLevelRef.current.textContent = `${Math.round(k * 100)}%`;
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        setDims({ width, height });
        setReady(true);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Precompute compound -> ingredient set mapping
  const compoundToIngredients = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const ing of ingredients) {
      for (const cid of ing.compoundIds) {
        if (!map.has(cid)) map.set(cid, new Set());
        map.get(cid)!.add(ing.id);
      }
    }
    return map;
  }, [ingredients]);

  // Precompute filtered ingredient IDs
  const hasActiveFilters =
    activeFilters.tasteProfile.length > 0 ||
    activeFilters.cuisine.length > 0 ||
    activeFilters.category.length > 0 ||
    activeFilters.dietary.length > 0;

  const filteredIngredientIds = useMemo(() => {
    if (!hasActiveFilters) return null;
    const ids = new Set<string>();
    for (const ing of ingredients) {
      if (ingredientMatchesFilters(ing, activeFilters, tasteScores)) {
        ids.add(ing.id);
      }
    }
    return ids;
  }, [ingredients, activeFilters, tasteScores, hasActiveFilters]);

  return (
    <div className="relative flex flex-col flex-1 min-h-0">
      {/* Filter result banner — only when filters active */}
      {hasActiveFilters && filteredIngredientIds && (
        <div
          className="fixed top-5 left-1/2 -translate-x-1/2 z-30 transition-all duration-300"
          style={{ marginLeft: panelOpen ? '-200px' : '0' }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 backdrop-blur-md border border-[var(--border)] shadow-sm">
            <span className="text-xs font-medium text-[var(--fg)]">
              Showing <strong className="tabular-nums">{filteredIngredientIds.size}</strong> of {ingredients.length} ingredients
            </span>
            <button
              onClick={clearFilters}
              className="text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors"
              title="Clear all filters"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <div ref={containerRef} className="flex-1 min-h-0">
        {ready && <ChordDiagram
          ingredients={ingredients}
          pairings={pairings}
          width={dims.width}
          height={dims.height}
          chordThreshold={0.3}
          selectedIngredients={selectedIngredients}
          hoveredIngredient={null}
          selectedCompound={selectedCompound}
          compoundToIngredients={compoundToIngredients}
          activeFilters={activeFilters}
          filteredIngredientIds={filteredIngredientIds}
          panelOpen={panelOpen}
          onBackgroundClick={onBackgroundClick}
          onZoomChange={handleZoomChange}
          onHover={onHover}
          onSelect={onSelect}
        />}
      </div>

      <div
        className="fixed bottom-5 z-30 text-[11px] text-[var(--fg-dim)] font-mono transition-all duration-300 ease-out flex items-center gap-2"
        style={{ right: panelOpen ? 'calc(400px + 1.25rem)' : '1.25rem' }}
      >
        <span
          ref={zoomLevelRef}
          className="tabular-nums font-semibold text-[var(--fg-muted)] text-[11px]"
        >
          100%
        </span>
        <span className="w-px h-3 bg-[var(--fg-dim)] opacity-25" />
        <div className="flex items-center gap-1.5 text-[var(--fg-dim)] opacity-60">
          <span className="relative group shrink-0 cursor-default">
            <ZoomIn size={11} />
            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-md bg-[var(--fg)] text-white text-[11px] font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity">Scroll to zoom</span>
          </span>
          <span className="w-px h-2.5 bg-current opacity-30" />
          <span className="relative group shrink-0 cursor-default">
            <Hand size={11} />
            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-md bg-[var(--fg)] text-white text-[11px] font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity">Drag to pan</span>
          </span>
          <span className="w-px h-2.5 bg-current opacity-30" />
          <span className="relative group shrink-0 cursor-default">
            <RotateCcw size={10} />
            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-md bg-[var(--fg)] text-white text-[11px] font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity">Double-click to reset</span>
          </span>
        </div>
        <span className="w-px h-3 bg-[var(--fg-dim)] opacity-25" />
        <span className="inline-flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#6b7280] opacity-60 shrink-0" />
          arc height = pairings
        </span>
      </div>
    </div>
  );
}
