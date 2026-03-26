import { Component, useEffect, useRef, useState, useCallback } from 'react';
import type { ReactNode, ErrorInfo } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { BookOpen, Zap, FlaskConical, Sparkles, BarChart3, Globe, AlertTriangle, RotateCcw, Bot, ChefHat } from 'lucide-react';
import { useFlavorStore } from './store/flavorStore';
import { ChordContainer } from './components/chord/ChordContainer';
import { SearchBar } from './components/ui/SearchBar';
import { IngredientPanel } from './components/panel/IngredientPanel';
import { KnowledgeBase } from './components/knowledge/KnowledgeBase';
import { useIngredientDetails } from './hooks/useIngredientDetails';
import { InfoPanel } from './components/ui/InfoPanel';
import { Logo } from './components/ui/Logo';
import { FilterPanel } from './components/filters/FilterPanel';
import { MobileLayout } from './components/mobile/MobileLayout';
import { SelectionDock } from './components/comparison/SelectionDock';
import { ChatPanel } from './components/chat/ChatPanel';
import { useChatStore } from './store/chatStore';
import { useBreakpoint } from './hooks/useBreakpoint';

// ── Error Boundary ──

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('TasteDNA Error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex items-center justify-center p-6">
          <div className="text-center max-w-md">
            <AlertTriangle size={40} className="mx-auto text-amber-500 mb-4" />
            <h1 className="text-xl font-bold mb-2">Something went wrong</h1>
            <p className="text-[var(--fg-muted)] text-sm mb-6">
              {this.state.error?.message || 'An unexpected error occurred while loading TasteDNA.'}
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--fg)] text-white text-sm font-semibold hover:bg-[#111] transition-colors"
            >
              <RotateCcw size={14} />
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ── Dev-only Pro Toggle ──

function ProToggle() {
  const isPro = useFlavorStore((s) => s.isPro);
  const togglePro = useFlavorStore((s) => s.togglePro);


  return (
    <button
      onClick={togglePro}
      aria-label={`Toggle pro mode, currently ${isPro ? 'pro' : 'free'}`}
      className="fixed bottom-5 left-5 z-50 flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors select-none"
      style={
        isPro
          ? { background: '#fef3c7', borderColor: '#fcd34d', color: '#92400e' }
          : { background: 'rgba(255,255,255,0.7)', borderColor: '#d1d5db', color: '#6b7280' }
      }
    >
      <span
        className="w-6 h-3.5 rounded-full relative transition-colors"
        style={{ backgroundColor: isPro ? '#f59e0b' : '#d1d5db' }}
      >
        <span
          className="absolute top-0.5 w-2.5 h-2.5 rounded-full bg-white shadow-sm transition-all"
          style={{ left: isPro ? '12px' : '2px' }}
        />
      </span>
      {isPro ? 'Pro' : 'Free'}
    </button>
  );
}

// ── Paywall Overlay ──

function PaywallOverlay() {
  const setShowPaywall = useFlavorStore((s) => s.setShowPaywall);
  const freeViewsUsed = useFlavorStore((s) => s.freeViewsUsed);
  const freeViewsLimit = useFlavorStore((s) => s.freeViewsLimit);

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Upgrade to Pro"
      style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) setShowPaywall(false); }}
    >
      <div className="relative max-w-[440px] w-full bg-white rounded-3xl overflow-hidden shadow-2xl">
        {/* Gradient header */}
        <div
          className="h-[140px] flex items-end justify-center pb-6 relative"
          style={{ background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 40%, #0f3460 100%)' }}
        >
          <div className="absolute inset-0 opacity-30" style={{ background: 'radial-gradient(circle at 30% 50%, #e07a5f 0%, transparent 50%), radial-gradient(circle at 70% 30%, #81b29a 0%, transparent 50%)' }} />
          <div className="relative flex items-center gap-3">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #fbbf24, #f59e0b)', boxShadow: '0 8px 32px rgba(251,191,36,0.4)' }}
            >
              <Zap size={26} className="text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white leading-tight">Go Pro</h2>
              <p className="text-white/60 text-sm">Unlock the full flavor graph</p>
            </div>
          </div>
        </div>

        <div className="px-7 py-6">
          {/* Usage indicator */}
          <div className="flex items-center justify-between mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-100">
            <span className="text-sm font-medium text-red-700">Daily explorations used</span>
            <span className="text-sm font-bold text-red-700 tabular-nums">{freeViewsUsed}/{freeViewsLimit}</span>
          </div>

          {/* Features */}
          <div className="space-y-3.5">
            {[
              { icon: BarChart3, label: 'Unlimited ingredient exploration', desc: 'No daily limits on the flavor graph' },
              { icon: FlaskConical, label: 'Flavor Lab', desc: 'Compare ingredients side-by-side with recipes' },
              { icon: Sparkles, label: 'All connection modes', desc: 'Harmony, Contrast, Bridge & Aroma filters' },
              { icon: Globe, label: 'Full Knowledge Base', desc: 'Deep dives, cuisine atlas & compound library' },
              { icon: Bot, label: 'AI Flavor Assistant', desc: 'Unlimited AI-powered flavor science chat' },
            ].map(({ icon: Icon, label, desc }) => (
              <div key={label} className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                  <Icon size={16} className="text-amber-700" />
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[var(--fg)]">{label}</div>
                  <div className="text-[12px] text-[var(--fg-muted)]">{desc}</div>
                </div>
              </div>
            ))}
          </div>

          {/* CTA */}
          <button
            className="mt-7 w-full py-3.5 rounded-2xl text-[14px] font-bold transition-all hover:brightness-105 hover:shadow-xl active:scale-[0.98]"
            style={{ background: 'linear-gradient(135deg, #fde68a, #fbbf24)', color: '#78350f', boxShadow: '0 6px 24px rgba(251,191,36,0.4)' }}
          >
            Upgrade to Pro
          </button>
          <button
            onClick={() => setShowPaywall(false)}
            className="mt-3 w-full py-2.5 text-[13px] font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Floating AI Chat Widget ──

function AiChatWidget() {
  const isOpen = useChatStore((s) => s.isOpen);
  const openChat = useChatStore((s) => s.openChat);
  const introAnimDone = useFlavorStore((s) => s.introAnimDone);
  const flavorLabOpen = useFlavorStore((s) => s.flavorLabOpen);
  const hasSelection = useFlavorStore((s) => s.selectedIngredients.size > 0);
  const autoOpened = useRef(false);

  // Auto-open chat after intro animation completes
  useEffect(() => {
    if (!introAnimDone || autoOpened.current) return;
    autoOpened.current = true;
    // Small delay so the chord diagram settles first
    const timer = setTimeout(() => openChat(), 800);
    return () => clearTimeout(timer);
  }, [introAnimDone, openChat]);

  if (!introAnimDone || flavorLabOpen) return null;

  // When ingredient panel is open, collapse to a small transparent pill
  const collapsed = hasSelection && !isOpen;

  return (
    <>
      {/* Floating button */}
      {!isOpen && (
        <button
          onClick={() => openChat()}
          className={`fixed z-[150] flex items-center justify-center transition-all duration-300 ease-out ${
            collapsed
              ? 'bottom-5 right-5 w-10 h-10 rounded-xl bg-amber-500/40 text-white/70 shadow-md backdrop-blur-sm hover:bg-amber-500/80 hover:text-white hover:w-14 hover:h-14 hover:rounded-2xl hover:shadow-lg'
              : 'bottom-14 right-14 w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/25 hover:shadow-xl hover:shadow-amber-500/30 hover:scale-105'
          } active:scale-95 animate-fade-in`}
          aria-label="Open AI chat"
        >
          <ChefHat size={collapsed ? 16 : 24} className="transition-all duration-300" />
        </button>
      )}

      {/* Chat panel — bottom-right, above Flavor Lab */}
      <ChatPanel />
    </>
  );
}

// ── Desktop View ──

function DesktopView() {
  const navigate = useNavigate();
  const ingredients = useFlavorStore((s) => s.ingredients);
  const compounds = useFlavorStore((s) => s.compounds);
  const pairingIndex = useFlavorStore((s) => s.pairingIndex);
  const idToSlug = useFlavorStore((s) => s.idToSlug);
  const clearSelection = useFlavorStore((s) => s.clearSelection);
  const introAnimDone = useFlavorStore((s) => s.introAnimDone);
  const showPaywall = useFlavorStore((s) => s.showPaywall);
  const { details } = useIngredientDetails();
  const [panelOpen, setPanelOpen] = useState(false);
  const chatIsOpen = useChatStore((s) => s.isOpen);

  // Mutual exclusivity: ingredient panel and chat cannot both be open
  useEffect(() => {
    if (details) {
      setPanelOpen(true);
      useChatStore.getState().closeChat();
    }
  }, [details]);

  useEffect(() => {
    if (chatIsOpen && panelOpen) {
      setPanelOpen(false);
      clearSelection();
    }
  }, [chatIsOpen, panelOpen, clearSelection]);

  const handleBackgroundClick = useCallback(() => {
    clearSelection();
    setPanelOpen(false);
  }, [clearSelection]);

  return (
    <div className="h-screen bg-[var(--bg)] text-[var(--fg)] flex flex-col overflow-hidden relative">
      <div className="relative flex flex-col flex-1 min-h-0">
        <ChordContainer panelOpen={panelOpen} onBackgroundClick={handleBackgroundClick} />
        {panelOpen && details && (
          <IngredientPanel
            details={details}
            onClose={() => setPanelOpen(false)}
            onOpenKnowledgeBase={() => {
              const slug = idToSlug.get(details.ingredient.id);
              navigate(slug ? `/kb/${slug}` : '/kb');
            }}
          />
        )}
      </div>

      {/* UI overlays — appear after intro animation */}
      {introAnimDone && (
        <>
          <div className="fixed top-5 left-5 z-30 animate-fade-in">
            <Logo
              ingredients={ingredients.length}
              compounds={compounds.length}
              pairings={pairingIndex.length}
            />
          </div>

          <FilterPanel />
          <InfoPanel />
          <SelectionDock />
          <ProToggle />

          <button
            onClick={() => navigate('/kb')}
            className="fixed top-5 right-[4.25rem] z-30 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full
                       bg-white/70 backdrop-blur-md border border-[var(--border)]
                       text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-muted)]
                       shadow-sm transition-colors text-xs font-medium animate-fade-in"
          >
            <BookOpen size={14} />
            Knowledge Base
          </button>
        </>
      )}

      {/* SearchBar has its own entrance animation */}
      <SearchBar panelOpen={panelOpen} />

      {/* Floating AI Chat — bottom-right, above Flavor Lab modal */}
      <AiChatWidget />

      {/* Paywall modal */}
      {showPaywall && <PaywallOverlay />}
    </div>
  );
}

// ── Main View (responsive) ──

function MainView() {
  const bp = useBreakpoint();

  if (bp === 'mobile') {
    return <MobileLayout />;
  }

  return <DesktopView />;
}

// ── Root App ──

function App() {
  const { isLoading, loadData } = useFlavorStore();

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex items-center justify-center">
        <div className="text-center flex flex-col items-center">
          <Logo ingredients={0} compounds={0} pairings={0} />
          <div className="text-[var(--fg-muted)] text-sm mt-3">Loading flavor data...</div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/" element={<MainView />} />
        <Route path="/kb/*" element={<KnowledgeBase />} />
      </Routes>
    </ErrorBoundary>
  );
}

export default App;
