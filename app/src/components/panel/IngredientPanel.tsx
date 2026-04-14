import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { BookOpen, FlaskConical, Check, ArrowLeft } from 'lucide-react';
import type { IngredientDetails, PairingDetail, PairingTag } from '../../hooks/useIngredientDetails';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { useFlavorStore } from '../../store/flavorStore';
import { PairingCard } from './PairingCard';
import { CompoundsTab } from './CompoundsTab';
import { CompareView } from './CompareView';

type TabId = 'science' | 'chefs' | 'compounds';

const FILTER_TAGS: { value: PairingTag | 'all'; label: string; color: string }[] = [
  { value: 'all', label: 'All', color: 'bg-gray-100 text-gray-700' },
  { value: 'classic', label: 'Classic', color: 'bg-amber-100 text-amber-700' },
  { value: 'crowd-favorite', label: 'Crowd Fav', color: 'bg-rose-100 text-rose-700' },
  { value: 'surprising', label: 'Surprising', color: 'bg-violet-100 text-violet-700' },
];

interface Props {
  details: IngredientDetails;
  onClose: () => void;
  onOpenKnowledgeBase: () => void;
}

export function IngredientPanel({ details, onClose, onOpenKnowledgeBase }: Props) {
  const tabBarRef = useRef<HTMLDivElement>(null);
  const tabIndicatorRef = useRef<HTMLDivElement>(null);
  const clearSelection = useFlavorStore((s) => s.clearSelection);
  const goBack = useFlavorStore((s) => s.goBackIngredient);
  const historyLength = useFlavorStore((s) => s.ingredientHistory.length);
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const removeFromComparison = useFlavorStore((s) => s.removeFromComparison);
  const ingredientMapStore = useFlavorStore((s) => s.ingredientMap);
  const [imgError, setImgError] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('science');
  const [visibleCount, setVisibleCount] = useState(20);
  const [filterTag, setFilterTag] = useState<PairingTag | 'all'>('all');
  const [compareTargetId, setCompareTargetId] = useState<string | null>(null);

  const { ingredient, imageUrl, compounds, pairings } = details;
  const color = groupColor(getFoodGroup(ingredient.category).groupId);
  const isInComparison = comparisonSet.has(ingredient.id);

  const mode = activeTab === 'chefs' ? 'chefs' : 'science';
  const isPairingTab = activeTab === 'science' || activeTab === 'chefs';

  // Filter + sort pairings: tab determines sort order, filterTag narrows list
  const filteredPairings = useMemo(() => {
    const items = filterTag === 'all'
      ? pairings
      : pairings.filter((d) => d.tags.includes(filterTag));

    const sorted = [...items];
    if (activeTab === 'chefs') {
      sorted.sort((a, b) => (b.pairing.recipeCount ?? 0) - (a.pairing.recipeCount ?? 0));
    } else {
      sorted.sort((a, b) => b.pairing.overlapScore - a.pairing.overlapScore);
    }
    return sorted;
  }, [pairings, activeTab, filterTag]);

  // Count tags for filter pills
  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = { all: pairings.length };
    for (const d of pairings) {
      for (const t of d.tags) {
        counts[t] = (counts[t] ?? 0) + 1;
      }
    }
    return counts;
  }, [pairings]);

  const tabs: { id: TabId; label: string; count: number }[] = [
    { id: 'science', label: 'Science says', count: pairings.length },
    { id: 'chefs', label: 'Chefs say', count: pairings.length },
    { id: 'compounds', label: 'Compounds', count: compounds.length },
  ];

  // Reset state when ingredient changes
  useEffect(() => {
    setImgError(false);
    setActiveTab('science');
    setVisibleCount(20);
    setFilterTag('all');
    setCompareTargetId(null);
  }, [ingredient.id]);

  // Reset visible count on tab/mode/sort change
  useEffect(() => {
    setVisibleCount(20);
  }, [activeTab, filterTag]);

  // Tab indicator positioning
  const updateIndicator = useCallback(() => {
    if (!tabBarRef.current || !tabIndicatorRef.current) return;
    const activeBtn = tabBarRef.current.querySelector(
      `[data-tab="${activeTab}"]`
    ) as HTMLElement | null;
    if (!activeBtn) return;
    tabIndicatorRef.current.style.left = `${activeBtn.offsetLeft}px`;
    tabIndicatorRef.current.style.width = `${activeBtn.offsetWidth}px`;
  }, [activeTab]);

  useEffect(() => {
    updateIndicator();
  }, [updateIndicator]);

  const handleClose = () => {
    clearSelection();
    onClose();
  };

  const renderPairingList = (items: PairingDetail[], emptyTitle: string, emptyDesc: string) => {
    const maxRc = items.reduce((max, d) => Math.max(max, d.pairing.recipeCount ?? 0), 0);
    return (
    <div className="px-5 space-y-1.5">
      {items.length > 0 ? (
        <>
          {items.slice(0, visibleCount).map((d) => (
            <PairingCard
              key={d.ingredient.id}
              detail={d}
              mode={mode}
              maxRecipeCount={maxRc}
              onCompare={(id) => setCompareTargetId(id)}
              selectedCategory={ingredient.category}
            />
          ))}
          {visibleCount < items.length && (
            <button
              onClick={() => setVisibleCount((c) => c + 20)}
              className="w-full py-2.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border-light)] hover:border-[var(--border)] rounded-lg transition-colors"
            >
              Show more ({items.length - visibleCount} remaining)
            </button>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center py-10 px-4">
          <svg width="120" height="80" viewBox="0 0 120 80" fill="none" className="mb-4">
            <circle cx="42" cy="40" r="28" stroke="#9ca3af" strokeWidth="1.5" strokeDasharray="4 3" />
            <circle cx="78" cy="40" r="28" stroke="#9ca3af" strokeWidth="1.5" strokeDasharray="4 3" />
            <path d="M60 16.5 A28 28 0 0 1 60 63.5 A28 28 0 0 1 60 16.5Z" fill="#9ca3af" opacity="0.12" />
            <path d="M56 36L64 44M64 36L56 44" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <p className="text-[13px] font-semibold text-[var(--fg)] mb-1">{emptyTitle}</p>
          <p className="text-[12px] text-[var(--fg-muted)] text-center leading-relaxed max-w-[220px]">
            {emptyDesc}
          </p>
        </div>
      )}
    </div>
  );
  };

  return (
    <div
      className="absolute right-0 top-0 bottom-0 w-[400px] bg-[var(--bg-panel)] border-l border-[var(--border-light)] flex flex-col z-40 overflow-hidden animate-[slide-in-right_0.3s_ease-out]"
    >
      {/* ── Header ── */}
      <div className="px-4 pt-3 pb-4">
        {/* Nav row: back + close */}
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={goBack}
            disabled={historyLength === 0}
            aria-label="Go back"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors ${
              historyLength > 0
                ? 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] cursor-pointer'
                : 'text-[var(--fg-dim)]/30 cursor-default'
            }`}
          >
            <ArrowLeft size={13} />
            Back
          </button>
          <button
            onClick={handleClose}
            aria-label="Close"
            className="w-7 h-7 flex items-center justify-center rounded-full text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
          >
            <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
              <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Ingredient info */}
        <div className="flex items-center gap-3.5">
          <div
            className="w-[64px] h-[64px] overflow-hidden shrink-0 rounded-2xl shadow-sm"
            style={{ border: `2px solid ${color}20` }}
          >
            {!imgError ? (
              <img
                src={imageUrl}
                alt={ingredient.name}
                className="w-full h-full object-cover"
                onError={() => setImgError(true)}
              />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center text-2xl font-bold"
                style={{ backgroundColor: `${color}12`, color }}
              >
                {ingredient.name[0]?.toUpperCase()}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="text-[18px] font-bold text-[var(--fg)] truncate leading-tight">
              {ingredient.name}
            </h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: color }}
              />
              <span className="text-[11px] text-[var(--fg-muted)] font-medium">
                {ingredient.category}
              </span>
            </div>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {(ingredient.clusterLabel ?? '')
                .split('(')[0]
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean)
                .slice(0, 3)
                .map((trait) => (
                  <span
                    key={trait}
                    className="px-1.5 py-px text-[11px] font-medium rounded-md"
                    style={{ backgroundColor: `${color}14`, color: `${color}cc` }}
                  >
                    {trait}
                  </span>
                ))}
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="mt-3 flex items-center gap-2">
          <button
            onClick={() => isInComparison ? removeFromComparison(ingredient.id) : addToComparison(ingredient.id)}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-[12px] font-bold rounded-xl transition-all active:scale-[0.97] hover:brightness-110 hover:shadow-md"
            style={
              isInComparison
                ? { backgroundColor: `${color}18`, color, border: `1.5px solid ${color}40` }
                : { backgroundColor: color, color: '#fff', border: `1.5px solid ${color}` }
            }
          >
            {isInComparison ? <Check size={14} strokeWidth={2.5} /> : <FlaskConical size={14} />}
            {isInComparison ? 'In Lab' : 'Add to Lab'}
          </button>
          <button
            onClick={onOpenKnowledgeBase}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-semibold rounded-xl border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-dim)] hover:bg-[var(--hover-bg)] transition-colors"
          >
            <BookOpen size={13} />
            Deep Dive
          </button>
        </div>
      </div>

      {/* ── Low-data decoding card ── */}
      {compounds.length < 5 && (
        <div className="mx-4 mb-3 rounded-xl overflow-hidden bg-white border border-[var(--border-light)]">
          <div className="flex items-center gap-4 px-4 py-4">
            {/* Mini illustration */}
            <div className="shrink-0">
              <svg width="80" height="80" viewBox="0 0 160 160" fill="none">
                <circle cx="80" cy="80" r="65" stroke={color} strokeWidth="0.8" strokeDasharray="5 4" opacity="0.2" />
                <circle cx="80" cy="80" r="45" stroke={color} strokeWidth="0.6" strokeDasharray="3 3" opacity="0.12" />
                <path d="M80 15 A65 65 0 0 1 138 52" stroke={color} strokeWidth="2.5" fill="none" opacity="0.7" strokeLinecap="round" />
                <path d="M138 52 A65 65 0 0 1 128 125" stroke={color} strokeWidth="1" strokeDasharray="4 5" fill="none" opacity="0.15" />
                <path d="M128 125 A65 65 0 0 1 55 142" stroke={color} strokeWidth="2" fill="none" opacity="0.5" strokeLinecap="round" />
                <path d="M55 142 A65 65 0 0 1 18 72" stroke={color} strokeWidth="1" strokeDasharray="4 5" fill="none" opacity="0.12" />
                <path d="M18 72 A65 65 0 0 1 80 15" stroke={color} strokeWidth="1.5" fill="none" opacity="0.35" strokeLinecap="round" />
                <circle cx="80" cy="80" r="20" stroke={color} strokeWidth="1" fill={color} fillOpacity="0.06" opacity="0.4" />
                <circle cx="80" cy="80" r="20" stroke={color} strokeWidth="0.5" fill="none" style={{ animation: 'flavor-ping 3s ease-in-out infinite', transformOrigin: '80px 80px' }} />
                <circle cx="80" cy="15" r="3.5" fill={color} opacity="0.8" />
                <circle cx="55" cy="142" r="3" fill={color} opacity="0.6" />
                <circle cx="80" cy="80" r="4" fill={color} opacity="0.6" />
                <line x1="80" y1="80" x2="80" y2="19" stroke={color} strokeWidth="0.8" opacity="0.5" />
                <line x1="80" y1="80" x2="57" y2="139" stroke={color} strokeWidth="0.7" opacity="0.35" />
                <line
                  x1="80" y1="80" x2="80" y2="12"
                  stroke={color} strokeWidth="1" opacity="0.5" strokeLinecap="round"
                  style={{ animation: 'flavor-scan 8s linear infinite', transformOrigin: '80px 80px' }}
                />
                <line
                  x1="80" y1="80" x2="80" y2="18"
                  stroke={color} strokeWidth="4" opacity="0.08" strokeLinecap="round"
                  style={{ animation: 'flavor-scan 8s linear infinite', transformOrigin: '80px 80px' }}
                />
              </svg>
            </div>

            {/* Text */}
            <div className="flex-1 min-w-0">
              <span
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold tracking-widest uppercase mb-2"
                style={{ backgroundColor: color + '18', color }}
              >
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: color }} />
                Decoding
              </span>
              <p className="text-[13px] font-bold text-[var(--fg)] leading-snug">
                {compounds.length === 0
                  ? 'Flavor DNA not yet sequenced'
                  : `${compounds.length} of ~30 compounds decoded`}
              </p>
              <p className="text-[11px] text-[var(--fg-muted)] mt-1 leading-relaxed">
                Early signals — experiments worth trying.
              </p>
              {/* Progress */}
              <div className="mt-2.5 max-w-[140px]">
                <div className="h-1 rounded-full overflow-hidden" style={{ backgroundColor: color + '15' }}>
                  <div
                    className="h-full rounded-full animate-pulse"
                    style={{
                      width: `${Math.max(compounds.length * 12, 4)}%`,
                      background: `linear-gradient(90deg, ${color}, ${color}80)`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab Bar ── */}
      <div className="px-5 relative">
        <div ref={tabBarRef} className="flex relative" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              data-tab={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 pb-2.5 pt-1 text-center transition-colors relative ${
                activeTab === tab.id
                  ? 'text-[var(--fg)]'
                  : 'text-[var(--fg-dim)] hover:text-[var(--fg-muted)]'
              }`}
            >
              <span className="text-[11px] font-semibold tracking-wide uppercase">
                {tab.label}
              </span>
              <span
                className={`ml-1.5 text-[11px] font-normal tabular-nums ${
                  activeTab === tab.id ? 'text-[var(--fg-muted)]' : 'text-[var(--fg-dim)]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}

          {/* Sliding indicator */}
          <div
            ref={tabIndicatorRef}
            className="absolute bottom-0 h-[2px] rounded-full transition-all duration-300 ease-out"
            style={{ background: '#374151' }}
          />
        </div>

        {/* Separator */}
        <div className="absolute bottom-0 left-5 right-5 h-px bg-[var(--border-light)]" />
      </div>

      {/* ── Tab Content ── */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden pt-4 pb-6">
        {/* Compare view — takes over when active */}
        {compareTargetId && (() => {
          const compareIngredient = ingredientMapStore.get(compareTargetId);
          if (!compareIngredient) return null;
          return (
            <CompareView
              ingredientA={ingredient}
              ingredientB={compareIngredient}
              onBack={() => setCompareTargetId(null)}
            />
          );
        })()}

        {!compareTargetId && activeTab === 'compounds' && (
          <CompoundsTab compounds={compounds} accentColor={color} ingredient={ingredient} />
        )}

        {!compareTargetId && isPairingTab && (
          <div>
            {/* Filter tag pills */}
            <div className="px-5 mb-3">
              <div className="flex flex-wrap gap-1.5">
                {FILTER_TAGS.map((ft) => {
                  const count = tagCounts[ft.value] ?? 0;
                  if (ft.value !== 'all' && count === 0) return null;
                  const isActive = filterTag === ft.value;
                  return (
                    <button
                      key={ft.value}
                      onClick={() => { setFilterTag(ft.value); setVisibleCount(20); }}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md transition-all ${
                        isActive
                          ? `${ft.color} ring-1 ring-current/20`
                          : 'bg-[var(--hover-bg)] text-[var(--fg-dim)] hover:text-[var(--fg-muted)]'
                      }`}
                    >
                      {ft.label}
                      <span className="text-[11px] opacity-70 tabular-nums">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {renderPairingList(
              filteredPairings,
              'No pairings found',
              'Try a different filter or switch tabs'
            )}
          </div>
        )}
      </div>
    </div>
  );
}
