import { useRef, useEffect, useState, useCallback } from 'react';
import { Routes, Route, useParams, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ArrowLeft, Dna, GitFork, ChefHat } from 'lucide-react';
import { useIngredientDetailsById } from '../../hooks/useIngredientDetailsById';
import { useFlavorStore } from '../../store/flavorStore';
import { useScrollReveal } from '../../hooks/useScrollReveal';
import { ProfileTab } from './ProfileTab';
import { ConnectionsTab } from './ConnectionsTab';
import { KitchenTab } from './KitchenTab';
import { KnowledgeHome } from './KnowledgeHome';

gsap.registerPlugin(useGSAP);

type KBTabId = 'profile' | 'connections' | 'kitchen';

const KB_TABS: { id: KBTabId; label: string; icon: typeof Dna }[] = [
  { id: 'profile', label: 'Profile', icon: Dna },
  { id: 'connections', label: 'Connections', icon: GitFork },
  { id: 'kitchen', label: 'Kitchen', icon: ChefHat },
];

/* ── Detail view (ingredient page with tabs) ── */

function KBDetailPage({ onClose }: { onClose: () => void }) {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabBarRef = useRef<HTMLDivElement>(null);
  const tabIndicatorRef = useRef<HTMLDivElement>(null);
  const tabContentRef = useRef<HTMLDivElement>(null);

  const slugMap = useFlavorStore((s) => s.slugMap);
  const idToSlug = useFlavorStore((s) => s.idToSlug);

  const viewingId = slug ? slugMap.get(slug) ?? null : null;
  const { details } = useIngredientDetailsById(viewingId);
  const [activeTab, setActiveTab] = useState<KBTabId>('profile');

  useScrollReveal(scrollRef);

  // Reset tab + scroll when slug changes
  useEffect(() => {
    setActiveTab('profile');
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [slug]);

  const handleNavigate = useCallback((id: string) => {
    const s = idToSlug.get(id);
    if (s) navigate(`/kb/${s}`);
  }, [idToSlug, navigate]);

  const handleBack = useCallback(() => {
    navigate(-1);
  }, [navigate]);

  // Tab indicator animation
  const updateIndicator = useCallback(() => {
    if (!tabBarRef.current || !tabIndicatorRef.current) return;
    const btn = tabBarRef.current.querySelector(`[data-kb-tab="${activeTab}"]`) as HTMLElement | null;
    if (!btn) return;
    gsap.to(tabIndicatorRef.current, {
      x: btn.offsetLeft, width: btn.offsetWidth,
      duration: 0.35, ease: 'power3.out',
    });
  }, [activeTab]);

  useEffect(() => { updateIndicator(); }, [updateIndicator]);

  // Tab content transition
  useEffect(() => {
    if (!tabContentRef.current || !viewingId) return;
    gsap.fromTo(tabContentRef.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' },
    );
  }, [activeTab, viewingId]);

  return (
    <>
      {/* Nav */}
      <div
        className="sticky top-0 z-10 flex items-center justify-between px-6 py-3 border-b border-[var(--border-light)]"
        style={{ backdropFilter: 'blur(12px)', backgroundColor: 'rgba(255,255,255,0.85)' }}
      >
        <div className="flex items-center gap-2 text-sm">
          <button
            onClick={handleBack}
            className="w-7 h-7 flex items-center justify-center rounded-full text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors mr-1"
          >
            <ArrowLeft size={16} />
          </button>
          <button
            onClick={() => navigate('/kb')}
            className="text-[var(--fg-dim)] hover:text-[var(--fg)] cursor-pointer"
          >
            Knowledge Base
          </button>
          {details && (
            <>
              <span className="text-[var(--fg-dim)]">/</span>
              <span className="font-semibold text-[var(--fg)]">{details.ingredient.name}</span>
            </>
          )}
        </div>

        <button
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center bg-[var(--bg)] border border-[var(--border)] rounded-full text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {/* Content */}
      {details ? (
        <div ref={scrollRef} className="flex-1 overflow-y-auto overflow-x-hidden hide-scrollbar">
          <div className="max-w-4xl mx-auto pb-16">
            {/* Tab bar */}
            <div className="px-8 mt-4 mb-2">
              <div className="border-b border-[var(--border-light)]">
                <div ref={tabBarRef} className="flex relative">
                  {KB_TABS.map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        data-kb-tab={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex-1 py-3 flex items-center justify-center gap-2 transition-colors relative ${
                          activeTab === tab.id
                            ? 'text-[var(--fg)]'
                            : 'text-[var(--fg-dim)] hover:text-[var(--fg-muted)]'
                        }`}
                      >
                        <Icon size={14} strokeWidth={activeTab === tab.id ? 2.5 : 1.5} />
                        <span className="text-[11px] font-semibold tracking-wide uppercase">
                          {tab.label}
                        </span>
                      </button>
                    );
                  })}
                  <div
                    ref={tabIndicatorRef}
                    className="absolute bottom-0 h-[2px] rounded-full"
                    style={{ background: '#374151' }}
                  />
                </div>
              </div>
            </div>

            {/* Tab content */}
            <div ref={tabContentRef}>
              {activeTab === 'profile' && (
                <ProfileTab
                  ingredient={details.ingredient}
                  imageUrl={details.imageUrl}
                  compounds={details.compounds}
                />
              )}
              {activeTab === 'connections' && (
                <ConnectionsTab
                  ingredient={details.ingredient}
                  pairings={details.pairings}
                  onNavigate={handleNavigate}
                />
              )}
              {activeTab === 'kitchen' && (
                <KitchenTab
                  ingredient={details.ingredient}
                  pairings={details.pairings}
                  onNavigate={handleNavigate}
                />
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-[var(--fg-dim)] text-sm">
          Ingredient not found
        </div>
      )}
    </>
  );
}

/* ── Home view (search + curated rows) ── */

function KBHomePage({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);
  const idToSlug = useFlavorStore((s) => s.idToSlug);

  useScrollReveal(scrollRef);

  const handleSelect = useCallback((id: string) => {
    const s = idToSlug.get(id);
    if (s) navigate(`/kb/${s}`);
  }, [idToSlug, navigate]);

  return (
    <>
      {/* Nav */}
      <div
        className="sticky top-0 z-10 flex items-center justify-between px-6 py-3 border-b border-[var(--border-light)]"
        style={{ backdropFilter: 'blur(12px)', backgroundColor: 'rgba(255,255,255,0.85)' }}
      >
        <div className="flex items-center gap-2 text-sm">
          <span className="text-[var(--fg-dim)]">Knowledge Base</span>
        </div>

        <button
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center bg-[var(--bg)] border border-[var(--border)] rounded-full text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto overflow-x-hidden hide-scrollbar">
        <div className="max-w-4xl mx-auto">
          <KnowledgeHome onSelectIngredient={handleSelect} />
        </div>
      </div>
    </>
  );
}

/* ── Shell (animation, escape key, body scroll lock) ── */

export function KnowledgeBase() {
  const overlayRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  // Entrance animation
  useGSAP(() => {
    if (!overlayRef.current) return;
    gsap.from(overlayRef.current, {
      opacity: 0, scale: 0.97, y: 30,
      duration: 0.5, ease: 'power3.out',
    });
  }, { scope: overlayRef });

  const handleClose = useCallback(() => {
    if (!overlayRef.current) { navigate('/'); return; }
    gsap.to(overlayRef.current, {
      opacity: 0, scale: 0.97, y: 30,
      duration: 0.3, ease: 'power2.in', onComplete: () => { navigate('/'); },
    });
  }, [navigate]);

  // Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handleClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose]);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[999] bg-[var(--bg-panel)] flex flex-col"
    >
      <Routes>
        <Route path=":slug" element={<KBDetailPage onClose={handleClose} />} />
        <Route path="*" element={<KBHomePage onClose={handleClose} />} />
      </Routes>
    </div>
  );
}
