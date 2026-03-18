import { useRef, useState, useEffect, useCallback } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { BookOpen, FlaskConical, Check } from 'lucide-react';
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
              <div className="flex flex-col items-center py-10 px-4">
                {/* Two overlapping circles — harmony illustration */}
                <svg width="120" height="80" viewBox="0 0 120 80" fill="none" className="mb-4">
                  <circle cx="42" cy="40" r="28" stroke="#9ca3af" strokeWidth="1.5" strokeDasharray="4 3" />
                  <circle cx="78" cy="40" r="28" stroke="#9ca3af" strokeWidth="1.5" strokeDasharray="4 3" />
                  <path d="M60 16.5 A28 28 0 0 1 60 63.5 A28 28 0 0 1 60 16.5Z" fill="#9ca3af" opacity="0.12" />
                  <path d="M56 36L64 44M64 36L56 44" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <p className="text-[13px] font-semibold text-[var(--fg)] mb-1">No harmony pairings</p>
                <p className="text-[12px] text-[var(--fg-muted)] text-center leading-relaxed max-w-[220px]">
                  This ingredient doesn't share enough compounds with others to form strong complementary connections
                </p>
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
              <div className="flex flex-col items-center py-10 px-4">
                {/* Two separate circles — contrast illustration */}
                <svg width="120" height="80" viewBox="0 0 120 80" fill="none" className="mb-4">
                  <circle cx="32" cy="40" r="22" stroke="#9ca3af" strokeWidth="1.5" strokeDasharray="4 3" />
                  <circle cx="88" cy="40" r="22" stroke="#9ca3af" strokeWidth="1.5" strokeDasharray="4 3" />
                  <path d="M55 40L58 34L61 46L64 34L67 46L70 40" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="28" cy="36" r="2.5" fill="#9ca3af" opacity="0.5" />
                  <circle cx="36" cy="44" r="2.5" fill="#9ca3af" opacity="0.5" />
                  <circle cx="84" cy="36" r="2.5" fill="#9ca3af" opacity="0.5" />
                  <circle cx="92" cy="44" r="2.5" fill="#9ca3af" opacity="0.5" />
                </svg>
                <p className="text-[13px] font-semibold text-[var(--fg)] mb-1">No contrast pairings</p>
                <p className="text-[12px] text-[var(--fg-muted)] text-center leading-relaxed max-w-[220px]">
                  This ingredient's compound profile overlaps too much with its pairings to create strong contrasts
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
