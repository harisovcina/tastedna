import { useState, useRef, useMemo, useCallback } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { SlidersHorizontal, X, ChevronDown, Info, Lock } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { getFlavorColor } from '../../utils/flavorColors';
import { getCuisineFlag } from '../../utils/cuisineFlags';
import { ingredientMatchesFilters } from '../../utils/filterHelpers';
const DIETARY_PREFERENCES = [
  { id: 'vegan', label: 'Vegan' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'dairy-free', label: 'Dairy-free' },
  { id: 'gluten-free', label: 'Gluten-free' },
  { id: 'nut-free', label: 'Nut-free' },
  { id: 'alcohol-free', label: 'Alcohol-free' },
  { id: 'halal', label: 'Halal' },
  { id: 'kosher', label: 'Kosher' },
];
import type { ConnectionMode } from '../../types/flavor';

gsap.registerPlugin(useGSAP);

const PRIMARY_TASTES = ['sweet', 'sour', 'bitter', 'umami', 'spicy', 'floral', 'fruity', 'nutty', 'smoky', 'herbal', 'earthy', 'woody'];

const MODE_INFO: { id: ConnectionMode; label: string; desc: string }[] = [
  { id: 'all', label: 'All', desc: 'Show all connections regardless of similarity.' },
  { id: 'harmony', label: 'Similar', desc: 'Pairs that share many flavor compounds — they taste naturally good together (e.g. strawberry + vanilla).' },
  { id: 'contrast', label: 'Contrasting', desc: 'Pairs that share almost no compounds — unexpected combos that can create exciting new flavors (e.g. chocolate + blue cheese).' },
  { id: 'bridge', label: 'Bridging', desc: 'Pairs with moderate overlap — a "bridge" ingredient connects two foods that don\'t pair directly. For example, mushroom bridges beef and chocolate because it shares some compounds with each.' },
  { id: 'aroma', label: 'Aroma', desc: 'Connections based on shared aromatic compounds only — the molecules you can smell. Aroma drives ~80% of flavor perception.' },
];

export function FilterPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [cuisineSearch, setCuisineSearch] = useState('');
  const [showAllCuisines, setShowAllCuisines] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number } | null>(null);
  const infoRef = useRef<HTMLDivElement>(null);

  const showTooltip = useCallback(() => {
    if (!infoRef.current) return;
    const rect = infoRef.current.getBoundingClientRect();
    setTooltip({ x: rect.left, y: rect.bottom + 6 });
  }, []);
  const hideTooltip = useCallback(() => setTooltip(null), []);

  const activeFilters = useFlavorStore((s) => s.activeFilters);
  const toggleFilter = useFlavorStore((s) => s.toggleFilter);
  const clearFilters = useFlavorStore((s) => s.clearFilters);
  const setConnectionMode = useFlavorStore((s) => s.setConnectionMode);
  const ingredients = useFlavorStore((s) => s.ingredients);
  const tasteScores = useFlavorStore((s) => s.tasteScores);
  const allCuisines = useFlavorStore((s) => s.allCuisines);
  const isPro = useFlavorStore((s) => s.isPro);
  const setShowPaywall = useFlavorStore((s) => s.setShowPaywall);

  const hasActiveFilters =
    activeFilters.tasteProfile.length > 0 ||
    activeFilters.cuisine.length > 0 ||
    activeFilters.dietary.length > 0;

  const matchCount = useMemo(() => {
    if (!hasActiveFilters) return ingredients.length;
    return ingredients.filter((i) =>
      ingredientMatchesFilters(i, activeFilters, tasteScores)
    ).length;
  }, [ingredients, activeFilters, tasteScores, hasActiveFilters]);

  const filteredCuisines = useMemo(() => {
    let list = allCuisines;
    if (cuisineSearch) {
      const q = cuisineSearch.toLowerCase();
      list = list.filter((c) => c.toLowerCase().includes(q));
    }
    return showAllCuisines ? list : list.slice(0, 12);
  }, [allCuisines, cuisineSearch, showAllCuisines]);

  useGSAP(() => {
    if (!panelRef.current) return;
    if (isOpen) {
      gsap.fromTo(panelRef.current,
        { x: -280, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.35, ease: 'power3.out' }
      );
    }
  }, { scope: panelRef, dependencies: [isOpen] });

  return (
    <>
      {/* Toggle button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed top-[calc(4.5rem+12px)] left-5 z-40 w-10 h-10 rounded-full flex items-center justify-center
                   bg-white/70 backdrop-blur-md border shadow-sm transition-colors
                   ${hasActiveFilters
                     ? 'border-[var(--fg)] text-[var(--fg)]'
                     : 'border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-muted)]'
                   }`}
      >
        <SlidersHorizontal size={16} />
        {hasActiveFilters && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[var(--fg)] text-white text-[11px] font-bold flex items-center justify-center">
            {activeFilters.tasteProfile.length + activeFilters.cuisine.length + activeFilters.dietary.length}
          </span>
        )}
      </button>

      {/* Panel */}
      {isOpen && (
        <div
          ref={panelRef}
          className="fixed top-[calc(4.5rem+12px)] left-5 z-40 w-[260px] max-h-[calc(100vh-120px)] flex flex-col
                     bg-white/90 backdrop-blur-xl border border-[var(--border)] rounded-xl shadow-lg overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-light)] shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[var(--fg)]">Filters</span>
              <span className="text-[11px] text-[var(--fg-muted)] tabular-nums">
                {matchCount}/{ingredients.length}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)] mr-1"
                >
                  Clear
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5 hide-scrollbar">
            {/* Connection Type — at top */}
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <h3 className="text-[11px] font-bold tracking-[0.15em] text-[var(--fg)] uppercase">
                  Connection Type
                </h3>
                <div
                  ref={infoRef}
                  onMouseEnter={showTooltip}
                  onMouseLeave={hideTooltip}
                  className="cursor-help"
                >
                  <Info size={11} className="text-[var(--fg-dim)]" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Connection mode">
                {MODE_INFO.map((mode) => {
                  const active = activeFilters.connectionMode === mode.id;
                  const locked = !isPro && mode.id !== 'all';
                  return (
                    <button
                      key={mode.id}
                      role="radio"
                      aria-checked={active}
                      aria-disabled={locked}
                      onClick={() => locked ? setShowPaywall(true) : setConnectionMode(mode.id)}
                      className={`group relative flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-all text-left ${
                        active
                          ? 'bg-[var(--fg)] text-white border-transparent'
                          : locked
                            ? 'border-[var(--border-light)] text-[var(--fg-dim)] opacity-60 cursor-default'
                            : 'border-[var(--border-light)] text-[var(--fg-muted)] hover:border-[var(--border)] hover:text-[var(--fg)]'
                      }`}
                    >
                      {mode.label}
                      {locked && (
                        <>
                          <Lock size={10} className="text-[var(--fg-dim)] shrink-0" />
                          <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-md bg-[var(--fg)] text-white text-[10px] font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                            Upgrade to Pro to unlock
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
              {activeFilters.connectionMode !== 'all' && (
                <p className="text-[11px] text-[var(--fg-dim)] mt-1.5 leading-relaxed">
                  {MODE_INFO.find((m) => m.id === activeFilters.connectionMode)?.desc}
                </p>
              )}
            </div>

            {/* Dietary Preferences */}
            <div>
              <h3 className="text-[11px] font-bold tracking-[0.15em] text-[var(--fg)] uppercase mb-2">
                Dietary
              </h3>
              <p className="text-[11px] text-[var(--fg-dim)] mb-2 leading-relaxed">
                Exclude ingredients that don't fit your diet
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DIETARY_PREFERENCES.map((pref) => {
                  const active = activeFilters.dietary.includes(pref.id);
                  return (
                    <button
                      key={pref.id}
                      onClick={() => toggleFilter('dietary', pref.id)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-all ${
                        active
                          ? 'bg-emerald-600 text-white border-transparent'
                          : 'border-[var(--border-light)] text-[var(--fg-muted)] hover:border-[var(--border)] hover:text-[var(--fg)]'
                      }`}
                    >
                      {pref.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Taste Profile */}
            <div>
              <h3 className="text-[11px] font-bold tracking-[0.15em] text-[var(--fg)] uppercase mb-2">
                Taste Profile
              </h3>
              <p className="text-[11px] text-[var(--fg-dim)] mb-2 leading-relaxed">
                Highlight ingredients with these dominant flavors
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRIMARY_TASTES.map((taste) => {
                  const active = activeFilters.tasteProfile.includes(taste);
                  const color = getFlavorColor(taste);
                  return (
                    <button
                      key={taste}
                      onClick={() => toggleFilter('tasteProfile', taste)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-all ${
                        active
                          ? 'border-transparent text-white shadow-sm'
                          : 'border-[var(--border-light)] text-[var(--fg-muted)] hover:border-[var(--border)] hover:text-[var(--fg)]'
                      }`}
                      style={active ? { backgroundColor: color } : undefined}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      {taste}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cuisine */}
            <div>
              <h3 className="text-[11px] font-bold tracking-[0.15em] text-[var(--fg)] uppercase mb-2">
                Cuisine
              </h3>
              <p className="text-[11px] text-[var(--fg-dim)] mb-2 leading-relaxed">
                Filter by culinary tradition
              </p>
              <input
                type="text"
                value={cuisineSearch}
                onChange={(e) => setCuisineSearch(e.target.value)}
                placeholder="Search cuisines..."
                className="w-full px-2.5 py-1.5 text-[11px] bg-[var(--bg)] border border-[var(--border-light)] rounded-lg text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none focus:border-[var(--border)] mb-2"
              />
              <div className="flex flex-wrap gap-1.5">
                {filteredCuisines.map((cuisine) => {
                  const active = activeFilters.cuisine.includes(cuisine);
                  return (
                    <button
                      key={cuisine}
                      onClick={() => toggleFilter('cuisine', cuisine)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-all ${
                        active
                          ? 'bg-[var(--fg)] text-white border-transparent'
                          : 'border-[var(--border-light)] text-[var(--fg-muted)] hover:border-[var(--border)] hover:text-[var(--fg)]'
                      }`}
                    >
                      <span className="text-[11px]">{getCuisineFlag(cuisine)}</span>
                      {cuisine}
                    </button>
                  );
                })}
              </div>
              {!showAllCuisines && allCuisines.length > 12 && !cuisineSearch && (
                <button
                  onClick={() => setShowAllCuisines(true)}
                  className="mt-2 flex items-center gap-1 text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                >
                  <ChevronDown size={12} />
                  Show all {allCuisines.length} cuisines
                </button>
              )}
            </div>

          </div>
        </div>
      )}
      {/* Tooltip rendered outside the panel so overflow doesn't clip it */}
      {tooltip && (
        <div
          className="fixed z-[9999] w-[220px] p-2.5 rounded-lg bg-[var(--fg)] text-white text-[11px] leading-relaxed shadow-lg"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          Controls which connections (lines) are shown based on how many flavor compounds two ingredients share.
        </div>
      )}
    </>
  );
}
