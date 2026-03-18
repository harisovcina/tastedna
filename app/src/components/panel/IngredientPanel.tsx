import { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { BookOpen, FlaskConical, Check } from 'lucide-react';
import type { IngredientDetails, PairingDetail } from '../../hooks/useIngredientDetails';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { useFlavorStore } from '../../store/flavorStore';
import { PairingCard } from './PairingCard';
import { CompoundsTab } from './CompoundsTab';

gsap.registerPlugin(useGSAP);

type TabId = 'compounds' | 'classic' | 'discover';

interface Props {
  details: IngredientDetails;
  onClose: () => void;
  onOpenKnowledgeBase: () => void;
}

/** Inline Venn icon for section headers — overlapping circles represent shared/separate chemistry */
function VennIcon({ variant }: { variant: 'harmony' | 'contrast' }) {
  if (variant === 'harmony') {
    // Two heavily overlapping circles
    return (
      <svg width="20" height="14" viewBox="0 0 20 14" className="shrink-0">
        <circle cx="7" cy="7" r="6" fill="#f59e0b" opacity={0.35} />
        <circle cx="13" cy="7" r="6" fill="#f59e0b" opacity={0.35} />
      </svg>
    );
  }
  // Two barely-touching circles
  return (
    <svg width="22" height="14" viewBox="0 0 22 14" className="shrink-0">
      <circle cx="6" cy="7" r="5.5" fill="#6366f1" opacity={0.3} />
      <circle cx="16" cy="7" r="5.5" fill="#6366f1" opacity={0.3} />
    </svg>
  );
}

export function IngredientPanel({ details, onClose, onOpenKnowledgeBase }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const tabIndicatorRef = useRef<HTMLDivElement>(null);
  const tabContentRef = useRef<HTMLDivElement>(null);
  const tabBarRef = useRef<HTMLDivElement>(null);
  const clearSelection = useFlavorStore((s) => s.clearSelection);
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const removeFromComparison = useFlavorStore((s) => s.removeFromComparison);
  const [imgError, setImgError] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('classic');
  const [visibleCount, setVisibleCount] = useState(20);
  const isInitialMount = useRef(true);
  const ingredientSwitchRef = useRef(false);

  const { ingredient, imageUrl, compounds, classic, discover } = details;
  const color = groupColor(getFoodGroup(ingredient.category).groupId);
  const isInComparison = comparisonSet.has(ingredient.id);

  // Split discover pairings into harmony + contrast sections
  const { discoverHarmonies, discoverContrasts } = useMemo(() => {
    const harmonies: PairingDetail[] = [];
    const contrasts: PairingDetail[] = [];
    for (const d of discover) {
      if (d.mode === 'harmony') harmonies.push(d);
      else contrasts.push(d);
    }
    return { discoverHarmonies: harmonies, discoverContrasts: contrasts };
  }, [discover]);

  const tabs: { id: TabId; label: string; count: number }[] = [
    { id: 'classic', label: 'Classic', count: classic.length },
    { id: 'discover', label: 'Discover', count: discover.length },
    { id: 'compounds', label: 'Compounds', count: compounds.length },
  ];

  // Reset state when ingredient changes — auto-switch to discover if classic is empty
  useEffect(() => {
    ingredientSwitchRef.current = true;
    setImgError(false);
    setActiveTab(classic.length > 0 ? 'classic' : 'discover');
    setVisibleCount(20);
  }, [ingredient.id, classic.length]);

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

  /** Renders Discover tab — two inline sections (Harmonies + Contrasts) with visual headers */
  const renderDiscoverTab = () => {
    if (discover.length === 0) {
      return renderPairingList(
        [],
        'No discover pairings',
        'All known pairings for this ingredient are in the Classic tab'
      );
    }

    // Running index for stagger animation across both sections
    let cardIndex = 0;

    return (
      <div className="px-5 space-y-4">
        {/* ── Harmonies section ── */}
        {discoverHarmonies.length > 0 && (
          <div>
            {/* Section header — warm amber accent */}
            <div className="flex items-center gap-2 mb-2.5 pl-0.5">
              <div className="w-[3px] h-4 rounded-full bg-amber-400" />
              <VennIcon variant="harmony" />
              <div className="flex-1 min-w-0">
                <span className="text-[11px] font-bold tracking-wide uppercase text-[var(--fg)]">
                  Harmonies
                </span>
                <span className="ml-1.5 text-[10px] text-[var(--fg-dim)] tabular-nums">
                  {discoverHarmonies.length}
                </span>
              </div>
            </div>
            <p className="text-[10px] text-[var(--fg-muted)] mb-2.5 pl-[18px] leading-relaxed">
              Shared chemistry — these ingredients overlap in flavor compounds
            </p>
            <div className="space-y-1.5">
              {discoverHarmonies.slice(0, visibleCount).map((d) => {
                const idx = cardIndex++;
                return (
                  <PairingCard
                    key={d.ingredient.id}
                    detail={d}
                    index={idx}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* ── Divider between sections ── */}
        {discoverHarmonies.length > 0 && discoverContrasts.length > 0 && (
          <div className="flex items-center gap-3 py-1">
            <div className="flex-1 h-px bg-[var(--border-light)]" />
            <svg width="16" height="10" viewBox="0 0 16 10" className="text-[var(--fg-dim)] shrink-0">
              <path d="M1 5h4M11 5h4M6 1l2 4-2 4M10 1L8 5l2 4" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.5" />
            </svg>
            <div className="flex-1 h-px bg-[var(--border-light)]" />
          </div>
        )}

        {/* ── Contrasts section ── */}
        {discoverContrasts.length > 0 && (
          <div>
            {/* Section header — cool indigo accent */}
            <div className="flex items-center gap-2 mb-2.5 pl-0.5">
              <div className="w-[3px] h-4 rounded-full bg-indigo-400" />
              <VennIcon variant="contrast" />
              <div className="flex-1 min-w-0">
                <span className="text-[11px] font-bold tracking-wide uppercase text-[var(--fg)]">
                  Contrasts
                </span>
                <span className="ml-1.5 text-[10px] text-[var(--fg-dim)] tabular-nums">
                  {discoverContrasts.length}
                </span>
              </div>
            </div>
            <p className="text-[10px] text-[var(--fg-muted)] mb-2.5 pl-[18px] leading-relaxed">
              Creative tension — different compound profiles that excite the palate
            </p>
            <div className="space-y-1.5">
              {discoverContrasts.slice(0, Math.max(0, visibleCount - discoverHarmonies.length)).map((d) => {
                const idx = cardIndex++;
                return (
                  <PairingCard
                    key={d.ingredient.id}
                    detail={d}
                    index={idx}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Show more button across both sections */}
        {visibleCount < discover.length && (
          <button
            onClick={() => setVisibleCount((c) => c + 20)}
            className="w-full py-2.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border-light)] hover:border-[var(--border)] rounded-lg transition-colors"
          >
            Show more ({discover.length - visibleCount} remaining)
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-0 bottom-0 w-[400px] bg-[var(--bg-panel)] border-l border-[var(--border-light)] flex flex-col z-40 overflow-hidden"
    >
      {/* Close button */}
      <button
        onClick={handleClose}
        aria-label="Close ingredient panel"
        className="absolute top-3 right-3 z-20 w-8 h-8 flex items-center justify-center bg-[var(--bg)] border border-[var(--border)] rounded-full text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>

      {/* ── Header ── */}
      <div className="p-5 pb-4">
        {/* Top row: image + meta */}
        <div className="flex items-start gap-3.5">
          <div
            className="w-[72px] h-[72px] overflow-hidden shrink-0 rounded-2xl shadow-sm"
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

          <div className="flex-1 min-w-0 py-0.5">
            <h2 className="text-[20px] font-bold text-[var(--fg)] truncate leading-tight">
              {ingredient.name}
            </h2>
            <div className="flex items-center gap-1.5 mt-1">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: color }}
              />
              <span className="text-[12px] text-[var(--fg-muted)] font-medium">
                {ingredient.category}
              </span>
            </div>
            <div className="flex flex-wrap gap-1 mt-2">
              {(ingredient.clusterLabel ?? '')
                .split('(')[0]
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean)
                .map((trait) => (
                  <span
                    key={trait}
                    className="px-1.5 py-px text-[10px] font-medium rounded-md text-[var(--fg-muted)]"
                    style={{ backgroundColor: `${color}14`, color: `${color}cc` }}
                  >
                    {trait}
                  </span>
                ))}
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="mt-4 flex items-center gap-2">
          <button
            onClick={() => isInComparison ? removeFromComparison(ingredient.id) : addToComparison(ingredient.id)}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-[12px] font-bold rounded-xl transition-all active:scale-[0.97] hover:brightness-110 hover:shadow-md"
            style={
              isInComparison
                ? { backgroundColor: `${color}18`, color, border: `1.5px solid ${color}40` }
                : { backgroundColor: color, color: '#fff', border: `1.5px solid ${color}` }
            }
          >
            {isInComparison ? <Check size={14} strokeWidth={2.5} /> : <FlaskConical size={14} />}
            {isInComparison ? 'Added to Lab' : 'Add to Flavor Lab'}
          </button>
          <button
            onClick={onOpenKnowledgeBase}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-[12px] font-semibold rounded-xl border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-dim)] hover:bg-[var(--hover-bg)] transition-colors"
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
                className={`ml-1.5 text-[10px] font-normal tabular-nums ${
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
        {activeTab === 'compounds' && (
          <CompoundsTab compounds={compounds} accentColor={color} ingredient={ingredient} />
        )}

        {activeTab === 'classic' && renderPairingList(
          classic,
          'No classic pairings',
          'Check the Discover tab for science-backed pairing suggestions'
        )}

        {activeTab === 'discover' && renderDiscoverTab()}
      </div>
    </div>
  );
}
