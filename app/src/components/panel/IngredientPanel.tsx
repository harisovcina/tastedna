import { useRef, useState, useEffect, useCallback } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { BookOpen, GitCompareArrows } from 'lucide-react';
import type { IngredientDetails } from '../../hooks/useIngredientDetails';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { useFlavorStore } from '../../store/flavorStore';
import { PairingCard } from './PairingCard';
import { CompoundsTab } from './CompoundsTab';

gsap.registerPlugin(useGSAP);

type TabId = 'compounds' | 'complementary' | 'contrasting';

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
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const removeFromComparison = useFlavorStore((s) => s.removeFromComparison);
  const [imgError, setImgError] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('complementary');
  const [visibleCount, setVisibleCount] = useState(20);
  const isInitialMount = useRef(true);
  const ingredientSwitchRef = useRef(false);

  const { ingredient, imageUrl, compounds, complementary, contrasting } = details;
  const color = groupColor(getFoodGroup(ingredient.category).groupId);
  const isInComparison = comparisonSet.has(ingredient.id);

  const tabs: { id: TabId; label: string; count: number }[] = [
    { id: 'complementary', label: 'Complement', count: complementary.length },
    { id: 'contrasting', label: 'Contrast', count: contrasting.length },
    { id: 'compounds', label: 'Compounds', count: compounds.length },
  ];

  // Reset state when ingredient changes
  useEffect(() => {
    ingredientSwitchRef.current = true;
    setImgError(false);
    setActiveTab('complementary');
    setVisibleCount(20);
  }, [ingredient.id]);

  // Reset visible count when tab changes
  useEffect(() => {
    setVisibleCount(20);
  }, [activeTab]);

  // Slide-in animation — first mount only
  useGSAP(() => {
    if (!panelRef.current) return;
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
    const sections = panelRef.current.querySelectorAll(':scope > div');
    gsap.fromTo(sections,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out', stagger: 0.04 }
    );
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

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-0 bottom-0 w-[400px] bg-[var(--bg-panel)] border-l border-[var(--border-light)] flex flex-col z-10 overflow-hidden"
    >
      {/* Close button */}
      <button
        onClick={handleClose}
        className="absolute top-3 right-3 z-20 w-8 h-8 flex items-center justify-center bg-[var(--bg)] border border-[var(--border)] rounded-full text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>

      {/* ── Header ── */}
      <div className="p-5 pb-4">
        <div className="flex items-start gap-4">
          <div className="w-[80px] h-[80px] overflow-hidden shrink-0 border border-[var(--border-light)] rounded-lg">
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
                style={{ backgroundColor: '#f3f4f6', color: '#1a1a1a' }}
              >
                {ingredient.name[0]?.toUpperCase()}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 pt-1">
            <h2 className="text-xl font-bold text-[var(--fg)] truncate">
              {ingredient.name}
            </h2>
            <p className="text-sm text-[var(--fg-muted)] mt-0.5">
              {ingredient.category}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {ingredient.clusterLabel
                .split('(')[0]
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean)
                .map((trait) => (
                  <span
                    key={trait}
                    className="px-2 py-0.5 text-[11px] font-medium rounded"
                    style={{ backgroundColor: '#374151', color: '#fff' }}
                  >
                    {trait}
                  </span>
                ))}
            </div>

            {/* Action buttons */}
            <div className="mt-3 flex items-center gap-2">
              <button
                onClick={onOpenKnowledgeBase}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg border border-[var(--border)] text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
              >
                <BookOpen size={13} />
                Deep Dive
              </button>
              <button
                onClick={() => isInComparison ? removeFromComparison(ingredient.id) : addToComparison(ingredient.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                  isInComparison
                    ? 'bg-[var(--fg)] text-white border-[var(--fg)] hover:opacity-90'
                    : 'border-[var(--border)] text-[var(--fg)] hover:bg-[var(--hover-bg)]'
                }`}
              >
                <GitCompareArrows size={13} />
                {isInComparison ? 'In Lab' : 'Add to Lab'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Tab Bar ── */}
      <div className="px-5 relative">
        <div ref={tabBarRef} className="flex relative">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              data-tab={tab.id}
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
          <CompoundsTab compounds={compounds} accentColor={color} />
        )}

        {activeTab === 'complementary' && (
          <div className="px-5 space-y-1.5">
            {complementary.length > 0 ? (
              <>
                {complementary.slice(0, visibleCount).map((d, i) => (
                  <PairingCard
                    key={d.ingredient.id}
                    detail={d}
                    index={i}
                  />
                ))}
                {visibleCount < complementary.length && (
                  <button
                    onClick={() => setVisibleCount((c) => c + 20)}
                    className="w-full py-2.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border-light)] hover:border-[var(--border)] rounded-lg transition-colors"
                  >
                    Show more ({complementary.length - visibleCount} remaining)
                  </button>
                )}
              </>
            ) : (
              <div className="text-center py-8 text-[var(--fg-dim)] text-sm">
                No complementary pairings found
              </div>
            )}
          </div>
        )}

        {activeTab === 'contrasting' && (
          <div className="px-5 space-y-1.5">
            {contrasting.length > 0 ? (
              <>
                {contrasting.slice(0, visibleCount).map((d, i) => (
                  <PairingCard
                    key={d.ingredient.id}
                    detail={d}
                    index={i}
                  />
                ))}
                {visibleCount < contrasting.length && (
                  <button
                    onClick={() => setVisibleCount((c) => c + 20)}
                    className="w-full py-2.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border-light)] hover:border-[var(--border)] rounded-lg transition-colors"
                  >
                    Show more ({contrasting.length - visibleCount} remaining)
                  </button>
                )}
              </>
            ) : (
              <div className="text-center py-8 text-[var(--fg-dim)] text-sm">
                No contrasting pairings found
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
