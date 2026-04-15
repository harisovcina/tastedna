import { Component, useEffect, useRef, useState, useCallback } from 'react';
import type { ReactNode, ErrorInfo } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { BookOpen, FlaskConical, AlertTriangle, RotateCcw, ChefHat } from 'lucide-react';
import { useFlavorStore } from './store/flavorStore';
import { useAuthStore } from './store/authStore';
import { useBlueprintStore } from './store/blueprintStore';
import { LoginButton } from './components/auth/LoginButton';
import { UserMenu } from './components/auth/UserMenu';
import { ProfilePage } from './pages/ProfilePage';
import { BlueprintPage } from './pages/BlueprintPage';
import { PublicProfilePage } from './pages/PublicProfilePage';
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
import { Toaster } from './components/ui/Toaster';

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

// ── Auth Widget ──

function AuthWidget() {
  const user = useAuthStore((s) => s.user);

  if (user) {
    return <UserMenu user={user} />;
  }

  return <LoginButton />;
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
  const setFlavorLabOpen = useFlavorStore((s) => s.setFlavorLabOpen);
  const { details } = useIngredientDetails();
  const [panelOpen, setPanelOpen] = useState(false);
  const chatIsOpen = useChatStore((s) => s.isOpen);

  // If the Flavor Lab modal was left open when we navigated to another route,
  // close it on return so the bottom-left dock isn't covered by a stale modal.
  useEffect(() => {
    setFlavorLabOpen(false);
  }, [setFlavorLabOpen]);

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

          <div className="fixed top-5 right-5 z-30 flex items-center gap-2 animate-fade-in">
            <InfoPanel />
            <button
              onClick={() => navigate('/kb')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full
                         bg-white/70 backdrop-blur-md border border-[var(--border)]
                         text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-muted)]
                         shadow-sm transition-colors text-xs font-medium"
            >
              <BookOpen size={14} />
              Knowledge Base
            </button>
            <AuthWidget />
          </div>
        </>
      )}

      {/* Flavor Lab dock — always mounted so it survives route remounts cleanly */}
      <SelectionDock />

      {/* SearchBar has its own entrance animation */}
      <SearchBar panelOpen={panelOpen} />

      {/* Floating AI Chat — bottom-right, above Flavor Lab modal */}
      <AiChatWidget />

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
  const fetchUser = useAuthStore((s) => s.fetchUser);
  const fetchBlueprints = useBlueprintStore((s) => s.fetchBlueprints);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Check auth state on mount and after OAuth redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('auth') === 'success' || params.get('auth') === 'failed') {
      window.history.replaceState({}, '', window.location.pathname);
    }
    fetchUser().then(() => fetchBlueprints());
  }, [fetchUser, fetchBlueprints]);

  const loadingScreen = (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex items-center justify-center">
      <div className="text-center flex flex-col items-center">
        <Logo ingredients={0} compounds={0} pairings={0} />
        <div className="text-[var(--fg-muted)] text-sm mt-3">Loading flavor data...</div>
      </div>
    </div>
  );

  return (
    <ErrorBoundary>
      <Toaster />
      <Routes>
        <Route path="/" element={isLoading ? loadingScreen : <MainView />} />
        <Route path="/kb/*" element={isLoading ? loadingScreen : <KnowledgeBase />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/b/:id" element={<BlueprintPage />} />
        <Route path="/u/:username" element={<PublicProfilePage />} />
      </Routes>
    </ErrorBoundary>
  );
}

export default App;
