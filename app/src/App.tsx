import { useEffect, useState, useCallback } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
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
import { Onboarding } from './components/ui/Onboarding';
import { SelectionDock } from './components/comparison/SelectionDock';
import { useBreakpoint } from './hooks/useBreakpoint';

// Temporary dev toggle — remove when real auth is in place
function ProToggle() {
  const isPro = useFlavorStore((s) => s.isPro);
  const togglePro = useFlavorStore((s) => s.togglePro);

  return (
    <button
      onClick={togglePro}
      className="fixed top-5 right-5 z-50 flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors select-none"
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

function DesktopView() {
  const navigate = useNavigate();
  const { ingredients, compounds, pairings } = useFlavorStore();
  const idToSlug = useFlavorStore((s) => s.idToSlug);
  const clearSelection = useFlavorStore((s) => s.clearSelection);
  const details = useIngredientDetails();
  const [panelOpen, setPanelOpen] = useState(false);

  useEffect(() => {
    if (details) {
      setPanelOpen(true);
    }
  }, [details]);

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

      <div className="fixed top-5 left-5 z-30">
        <Logo
          ingredients={ingredients.length}
          compounds={compounds.length}
          pairings={pairings.length}
        />
      </div>

      <SearchBar panelOpen={panelOpen} />
      <FilterPanel />
      <InfoPanel />
      <Onboarding />
      <SelectionDock />
      <ProToggle />

      <button
        onClick={() => navigate('/kb')}
        className="fixed bottom-5 left-[4.25rem] z-50 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full
                   bg-white/70 backdrop-blur-md border border-[var(--border)]
                   text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-muted)]
                   shadow-sm transition-colors text-xs font-medium"
      >
        <BookOpen size={14} />
        Knowledge Base
      </button>
    </div>
  );
}

function MainView() {
  const bp = useBreakpoint();

  if (bp === 'mobile') {
    return <MobileLayout />;
  }

  return <DesktopView />;
}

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
    <Routes>
      <Route path="/" element={<MainView />} />
      <Route path="/kb/*" element={<KnowledgeBase />} />
    </Routes>
  );
}

export default App;
