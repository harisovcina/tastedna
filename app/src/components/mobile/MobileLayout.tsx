import { useState, useCallback } from 'react';
import { MobileHome } from './MobileHome';
import { RadialGraph } from './RadialGraph';
import { MobileIngredientSheet } from './MobileIngredientSheet';

type MobileView = 'home' | 'radial';

export function MobileLayout() {
  const [view, setView] = useState<MobileView>('home');
  const [activeIngredientId, setActiveIngredientId] = useState<string | null>(null);
  const [sheetIngredientId, setSheetIngredientId] = useState<string | null>(null);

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
    </div>
  );
}
