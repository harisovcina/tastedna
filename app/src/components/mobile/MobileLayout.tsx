import { useState, useCallback } from 'react';
import { ChefHat } from 'lucide-react';
import { MobileHome } from './MobileHome';
import { RadialGraph } from './RadialGraph';
import { MobileIngredientSheet } from './MobileIngredientSheet';
import { MobileChatSheet } from './MobileChatSheet';
import { useChatStore } from '../../store/chatStore';

type MobileView = 'home' | 'radial';

export function MobileLayout() {
  const [view, setView] = useState<MobileView>('home');
  const [activeIngredientId, setActiveIngredientId] = useState<string | null>(null);
  const [sheetIngredientId, setSheetIngredientId] = useState<string | null>(null);
  const chatIsOpen = useChatStore((s) => s.isOpen);
  const openChat = useChatStore((s) => s.openChat);

  const handleSelectIngredient = useCallback((id: string) => {
    setActiveIngredientId(id);
    setView('radial');
  }, []);

  const handleBack = useCallback(() => {
    setView('home');
    setActiveIngredientId(null);
  }, []);

  const handleOpenDetail = useCallback((id: string) => {
    setSheetIngredientId(id);
  }, []);

  const handleNavigateFromSheet = useCallback((id: string) => {
    setSheetIngredientId(null);
    setActiveIngredientId(id);
    setView('radial');
  }, []);

  return (
    <div className="h-screen bg-[var(--bg)] flex flex-col overflow-hidden">
      {view === 'home' && (
        <div className="flex-1 overflow-y-auto">
          <MobileHome onSelectIngredient={handleSelectIngredient} />
        </div>
      )}

      {view === 'radial' && activeIngredientId && (
        <>
          <RadialGraph
            ingredientId={activeIngredientId}
            onSelectIngredient={handleSelectIngredient}
            onBack={handleBack}
            onOpenDetail={handleOpenDetail}
          />
        </>
      )}

      {/* Detail sheet */}
      {sheetIngredientId && (
        <MobileIngredientSheet
          ingredientId={sheetIngredientId}
          onClose={() => setSheetIngredientId(null)}
          onNavigate={handleNavigateFromSheet}
        />
      )}

      {/* Floating AI button */}
      {!chatIsOpen && (
        <button
          onClick={() => openChat()}
          className="fixed bottom-14 right-10 z-50 w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white
                     flex items-center justify-center shadow-lg shadow-amber-500/30 active:scale-95 transition-transform"
          aria-label="Open AI chat"
        >
          <ChefHat size={26} />
        </button>
      )}

      {/* Mobile AI Chat */}
      <MobileChatSheet />
    </div>
  );
}
