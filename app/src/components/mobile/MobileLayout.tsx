import { useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Plus, ChefHat, FlaskConical, X } from 'lucide-react';
import { MobileHome } from './MobileHome';
import { RadialGraph } from './RadialGraph';
import { MobileIngredientSheet } from './MobileIngredientSheet';
import { MobileChatSheet } from './MobileChatSheet';
import { ComparisonModal } from '../comparison/ComparisonModal';
import { useChatStore } from '../../store/chatStore';
import { useFlavorStore } from '../../store/flavorStore';

gsap.registerPlugin(useGSAP);

type MobileView = 'home' | 'ingredient';

export function MobileLayout() {
  const [view, setView] = useState<MobileView>('home');
  const [activeIngredientId, setActiveIngredientId] = useState<string | null>(null);
  const [ingredientHistory, setIngredientHistory] = useState<string[]>([]);
  const [sheetIngredientId, setSheetIngredientId] = useState<string | null>(null);
  const [fabOpen, setFabOpen] = useState(false);

  const chatIsOpen = useChatStore((s) => s.isOpen);
  const openChat = useChatStore((s) => s.openChat);
  const flavorLabOpen = useFlavorStore((s) => s.flavorLabOpen);
  const setFlavorLabOpen = useFlavorStore((s) => s.setFlavorLabOpen);

  // ── Navigation with history ──

  const handleSelectIngredient = useCallback(
    (id: string) => {
      // Push current ingredient to history stack (if we're already viewing one)
      if (activeIngredientId && activeIngredientId !== id) {
        setIngredientHistory((prev) => [...prev, activeIngredientId]);
      }
      setActiveIngredientId(id);
      setView('ingredient');
    },
    [activeIngredientId],
  );

  const handleBack = useCallback(() => {
    if (ingredientHistory.length > 0) {
      // Pop last ingredient from history
      const prev = ingredientHistory[ingredientHistory.length - 1];
      setIngredientHistory((h) => h.slice(0, -1));
      setActiveIngredientId(prev);
      // Stay on ingredient view
    } else {
      // No history — go home
      setView('home');
      setActiveIngredientId(null);
    }
  }, [ingredientHistory]);

  const handleOpenDetail = useCallback((id: string) => {
    setSheetIngredientId(id);
  }, []);

  const handleNavigateFromSheet = useCallback(
    (id: string) => {
      setSheetIngredientId(null);
      handleSelectIngredient(id);
    },
    [handleSelectIngredient],
  );

  // ── FAB actions ──

  const handleOpenChat = useCallback(() => {
    setFabOpen(false);
    openChat();
  }, [openChat]);

  const handleOpenLab = useCallback(() => {
    setFabOpen(false);
    setFlavorLabOpen(true);
  }, [setFlavorLabOpen]);

  // Hide FAB when chat or lab is open
  const showFab = !chatIsOpen && !flavorLabOpen;

  return (
    <div className="h-screen bg-[var(--bg)] flex flex-col overflow-hidden">
      {view === 'home' && (
        <div className="flex-1 overflow-y-auto">
          <MobileHome onSelectIngredient={handleSelectIngredient} />
        </div>
      )}

      {view === 'ingredient' && activeIngredientId && (
        <RadialGraph
          ingredientId={activeIngredientId}
          onSelectIngredient={handleSelectIngredient}
          onBack={handleBack}
          onClose={() => {
            setView('home');
            setActiveIngredientId(null);
            setIngredientHistory([]);
          }}
          onOpenDetail={handleOpenDetail}
        />
      )}

      {/* Detail sheet */}
      {sheetIngredientId && (
        <MobileIngredientSheet
          ingredientId={sheetIngredientId}
          onClose={() => setSheetIngredientId(null)}
          onNavigate={handleNavigateFromSheet}
        />
      )}

      {/* ── Expandable FAB ── */}
      {showFab && (
        <FloatingActionMenu
          isOpen={fabOpen}
          onToggle={() => setFabOpen((o) => !o)}
          onOpenChat={handleOpenChat}
          onOpenLab={handleOpenLab}
        />
      )}

      {/* Mobile AI Chat */}
      <MobileChatSheet />

      {/* Flavor Lab modal (portal) */}
      {flavorLabOpen &&
        createPortal(<ComparisonModal onClose={() => setFlavorLabOpen(false)} />, document.body)}
    </div>
  );
}

// ── Floating Action Menu ──

function FloatingActionMenu({
  isOpen,
  onToggle,
  onOpenChat,
  onOpenLab,
}: {
  isOpen: boolean;
  onToggle: () => void;
  onOpenChat: () => void;
  onOpenLab: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const bubble1Ref = useRef<HTMLButtonElement>(null);
  const bubble2Ref = useRef<HTMLButtonElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  useGSAP(
    () => {
      if (!menuRef.current || !bubble1Ref.current || !bubble2Ref.current || !fabRef.current) return;

      tlRef.current?.kill();

      if (isOpen) {
        const tl = gsap.timeline();
        tl.to(fabRef.current, { rotation: 45, duration: 0.2, ease: 'power2.out' }, 0);
        tl.fromTo(
          [bubble1Ref.current, bubble2Ref.current],
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.25, ease: 'power3.out', stagger: 0.05 },
          0,
        );
        tlRef.current = tl;
      } else {
        const tl = gsap.timeline();
        tl.to([bubble1Ref.current, bubble2Ref.current], { y: 8, opacity: 0, duration: 0.15, ease: 'power2.in' }, 0);
        tl.to(fabRef.current, { rotation: 0, duration: 0.15, ease: 'power2.in' }, 0);
        tlRef.current = tl;
      }
    },
    { scope: menuRef, dependencies: [isOpen] },
  );

  return (
    <div ref={menuRef} className="fixed bottom-0 left-0 right-0 z-50">
      {/* Invisible tap-catcher (no overlay) */}
      <div
        ref={backdropRef}
        className={`fixed inset-0 ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
        style={{ opacity: 0 }}
        onClick={onToggle}
      />

      {/* Bubble options — stacked, frosted glass */}
      <div className="absolute bottom-24 right-5 flex flex-col items-end gap-3">
        {/* Flavor Lab */}
        <button
          ref={bubble2Ref}
          onClick={onOpenLab}
          className="flex items-center gap-3 pl-5 pr-3 py-3 rounded-2xl active:scale-95 transition-transform"
          style={{
            opacity: 0,
            background: 'rgba(255,255,255,0.55)',
            backdropFilter: 'blur(24px) saturate(1.8)',
            WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.06), 0 0 0 1px rgba(255,255,255,0.5) inset',
          }}
        >
          <span className="text-[15px] font-bold text-[var(--fg)] whitespace-nowrap">Flavor Lab</span>
          <div className="w-10 h-10 rounded-xl bg-violet-500 flex items-center justify-center shrink-0 shadow-md shadow-violet-500/30">
            <FlaskConical size={18} className="text-white" />
          </div>
        </button>

        {/* AI Chef */}
        <button
          ref={bubble1Ref}
          onClick={onOpenChat}
          className="flex items-center gap-3 pl-5 pr-3 py-3 rounded-2xl active:scale-95 transition-transform"
          style={{
            opacity: 0,
            background: 'rgba(255,255,255,0.55)',
            backdropFilter: 'blur(24px) saturate(1.8)',
            WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.06), 0 0 0 1px rgba(255,255,255,0.5) inset',
          }}
        >
          <span className="text-[15px] font-bold text-[var(--fg)] whitespace-nowrap">AI Chef</span>
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shrink-0 shadow-md shadow-amber-500/30">
            <ChefHat size={18} className="text-white" />
          </div>
        </button>
      </div>

      {/* Main FAB */}
      <button
        ref={fabRef}
        onClick={onToggle}
        className={`absolute bottom-6 right-6 w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg active:scale-90 transition-[box-shadow] ${
          isOpen
            ? 'bg-[var(--fg)] shadow-black/20'
            : 'bg-gradient-to-br from-amber-500 to-orange-600 shadow-amber-500/30'
        }`}
        aria-label={isOpen ? 'Close menu' : 'Open menu'}
      >
        {isOpen ? (
          <X size={22} className="text-white" />
        ) : (
          <Plus size={24} className="text-white" />
        )}
      </button>
    </div>
  );
}
