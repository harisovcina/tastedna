import { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { BookOpen, FlaskConical, Check, ChevronDown, ArrowLeft } from 'lucide-react';
import type { IngredientDetails, PairingDetail, PairingTag } from '../../hooks/useIngredientDetails';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { useFlavorStore } from '../../store/flavorStore';
import { PairingCard } from './PairingCard';
import { CompoundsTab } from './CompoundsTab';
import { CompareView } from './CompareView';

gsap.registerPlugin(useGSAP);

type TabId = 'pairings' | 'compounds';
type SortBy = 'culinary' | 'overlap' | 'popularity' | 'surprising';

const SORT_OPTIONS: { value: SortBy; label: string }[] = [
  { value: 'culinary', label: 'Best Match' },
  { value: 'overlap', label: 'Compound Overlap' },
  { value: 'popularity', label: 'Most Popular' },
  { value: 'surprising', label: 'Most Surprising' },
];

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
  const panelRef = useRef<HTMLDivElement>(null);
  const tabIndicatorRef = useRef<HTMLDivElement>(null);
  const tabContentRef = useRef<HTMLDivElement>(null);
  const tabBarRef = useRef<HTMLDivElement>(null);
  const clearSelection = useFlavorStore((s) => s.clearSelection);
  const goBack = useFlavorStore((s) => s.goBackIngredient);
  const historyLength = useFlavorStore((s) => s.ingredientHistory.length);
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const removeFromComparison = useFlavorStore((s) => s.removeFromComparison);
  const [imgError, setImgError] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('pairings');
  const [visibleCount, setVisibleCount] = useState(20);
  const [sortBy, setSortBy] = useState<SortBy>('culinary');
  const [filterTag, setFilterTag] = useState<PairingTag | 'all'>('all');
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [compareTargetId, setCompareTargetId] = useState<string | null>(null);
  const ingredientMapStore = useFlavorStore((s) => s.ingredientMap);
  const isInitialMount = useRef(true);
  const ingredientSwitchRef = useRef(false);

  const { ingredient, imageUrl, compounds, pairings } = details;
  const color = groupColor(getFoodGroup(ingredient.category).groupId);
  const isInComparison = comparisonSet.has(ingredient.id);

  // Sort + filter pairings
  const filteredPairings = useMemo(() => {
    let items = filterTag === 'all'
      ? pairings
      : pairings.filter((d) => d.tags.includes(filterTag));

    const sorted = [...items];
    switch (sortBy) {
      case 'culinary':
        sorted.sort((a, b) => b.culinaryScore - a.culinaryScore);
        break;
      case 'overlap':
        sorted.sort((a, b) => b.pairing.overlapScore - a.pairing.overlapScore);
        break;
      case 'popularity':
        sorted.sort((a, b) => (b.pairing.recipeCount ?? 0) - (a.pairing.recipeCount ?? 0));
        break;
      case 'surprising':
        // High overlap + low recipe evidence = most surprising
        sorted.sort((a, b) => {
          const scoreA = a.pairing.overlapScore * (1 - (a.pairing.recipeCooccurrence ?? 0));
          const scoreB = b.pairing.overlapScore * (1 - (b.pairing.recipeCooccurrence ?? 0));
          return scoreB - scoreA;
        });
        break;
    }
    return sorted;
  }, [pairings, sortBy, filterTag]);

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
    { id: 'pairings', label: 'Pairings', count: pairings.length },
    { id: 'compounds', label: 'Compounds', count: compounds.length },
  ];

  // Reset state when ingredient changes
  useEffect(() => {
    ingredientSwitchRef.current = true;
    setImgError(false);
    setActiveTab('pairings');
    setVisibleCount(20);
    setSortBy('culinary');
    setFilterTag('all');
    setCompareTargetId(null);
  }, [ingredient.id]);

  // Reset visible count when tab changes
  useEffect(() => {
    setVisibleCount(20);
  }, [activeTab]);

  // Slide-in animation — first mount only (respects reduced motion)
  useGSAP(() => {
    if (!panelRef.current) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;
    gsap.from(panelRef.current, {
      x: 400,
      ease: 'back.out(1.7)',
      duration: 0.4,
    });
  }, { scope: panelRef });

  // Subtle content refresh on ingredient switch
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (!panelRef.current) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;
    const sections = panelRef.current.querySelectorAll(':scope > div');
    const tween = gsap.fromTo(sections,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out', stagger: 0.04 }
    );
    return () => { tween.kill(); };
  }, [ingredient.id]);

  // Tab indicator animation
  const updateIndicator = useCallback(() => {
    if (!tabBarRef.current || !tabIndicatorRef.current) return;
    const activeBtn = tabBarRef.current.querySelector(
      `[data-tab="${activeTab}"]`
    ) as HTMLElement | null;
    if (!activeBtn) return;

    gsap.to(tabIndicatorRef.current, {
      x: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      duration: 0.35,
      ease: 'power3.out',
    });
  }, [activeTab]);

  useEffect(() => {
    updateIndicator();
  }, [updateIndicator]);

  // Tab content transition (skip when caused by ingredient switch)
  useEffect(() => {
    if (ingredientSwitchRef.current) {
      ingredientSwitchRef.current = false;
      return;
    }
    if (!tabContentRef.current) return;
    gsap.fromTo(
      tabContentRef.current,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }
    );
  }, [activeTab]);

  const handleClose = () => {
    if (isExiting) return;
    setIsExiting(true);
    if (!panelRef.current) {
      clearSelection();
      onClose();
      return;
    }
    gsap.to(panelRef.current, {
      x: 400,
      ease: 'power2.in',
      duration: 0.25,
      onComplete: () => {
        clearSelection();
        onClose();
      },
    });
  };

  const renderPairingList = (items: PairingDetail[], emptyTitle: string, emptyDesc: string) => (
    <div className="px-5 space-y-1.5">
      {items.length > 0 ? (
        <>
          {items.slice(0, visibleCount).map((d, i) => (
            <PairingCard
              key={d.ingredient.id}
              detail={d}
              index={i}
              onCompare={(id) => setCompareTargetId(id)}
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

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-0 bottom-0 w-[400px] bg-[var(--bg-panel)] border-l border-[var(--border-light)] flex flex-col z-40 overflow-hidden"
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
                    className="px-1.5 py-px text-[10px] font-medium rounded-md"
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
            className="absolute bottom-0 h-[2px] rounded-full"
            style={{
              background: '#374151',
            }}
          />
        </div>

        {/* Separator */}
        <div className="absolute bottom-0 left-5 right-5 h-px bg-[var(--border-light)]" />
      </div>

      {/* ── Tab Content ── */}
      <div ref={tabContentRef} className="flex-1 overflow-y-auto overflow-x-hidden pt-4 pb-6">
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

        {!compareTargetId && activeTab === 'pairings' && (
          <div>
            {/* Sort + Filter controls */}
            <div className="px-5 mb-3 space-y-2.5">
              {/* Sort dropdown */}
              <div className="relative">
                <button
                  onClick={() => setShowSortDropdown(!showSortDropdown)}
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors"
                >
                  Sort: {SORT_OPTIONS.find((o) => o.value === sortBy)?.label}
                  <ChevronDown size={12} className={`transition-transform ${showSortDropdown ? 'rotate-180' : ''}`} />
                </button>
                {showSortDropdown && (
                  <div className="absolute top-full left-0 mt-1 bg-[var(--bg)] border border-[var(--border)] rounded-lg shadow-lg z-50 py-1 min-w-[160px]">
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => { setSortBy(opt.value); setShowSortDropdown(false); setVisibleCount(20); }}
                        className={`w-full text-left px-3 py-1.5 text-[12px] transition-colors ${
                          sortBy === opt.value
                            ? 'font-semibold text-[var(--fg)] bg-[var(--hover-bg)]'
                            : 'text-[var(--fg-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--fg)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Filter tag pills */}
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
                      <span className="text-[10px] opacity-70 tabular-nums">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {renderPairingList(
              filteredPairings,
              'No pairings found',
              'Try a different filter or sort option'
            )}
          </div>
        )}
      </div>
    </div>
  );
}
