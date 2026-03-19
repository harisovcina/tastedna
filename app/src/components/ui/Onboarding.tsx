import { useState, useRef, useEffect } from 'react';
import gsap from 'gsap';

const STORAGE_KEY = 'tastedna-onboarding-dismissed';

export function Onboarding() {
  const [visible, setVisible] = useState(() => {
    try {
      return !localStorage.getItem(STORAGE_KEY);
    } catch {
      return true;
    }
  });
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!overlayRef.current || !visible) return;
    gsap.fromTo(overlayRef.current,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.5, ease: 'back.out(1.7)', delay: 1.5 }
    );
  }, [visible]);

  if (!visible) return null;

  const dismiss = () => {
    if (!overlayRef.current) { setVisible(false); return; }
    gsap.to(overlayRef.current, {
      opacity: 0, y: 10, duration: 0.25, ease: 'power2.in',
      onComplete: () => {
        try { localStorage.setItem(STORAGE_KEY, '1'); } catch { /* noop */ }
        setVisible(false);
      },
    });
  };

  return (
    <div
      ref={overlayRef}
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[340px] bg-white/90 backdrop-blur-xl border border-[var(--border)] rounded-2xl shadow-xl p-5"
    >
      <h3 className="text-sm font-bold text-[var(--fg)] mb-2">Welcome to TasteDNA</h3>
      <p className="text-[12px] text-[var(--fg-muted)] leading-relaxed mb-3">
        Discover how ingredients connect through shared flavor compounds.
        Each arc is an ingredient. Lines show shared compounds. Click any arc to explore pairings.
      </p>
      <div className="space-y-1.5 text-[11px] text-[var(--fg-muted)] mb-4">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded bg-[var(--bg)] border border-[var(--border)] flex items-center justify-center text-[11px]">1</span>
          <span>Click an ingredient arc on the ring</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded bg-[var(--bg)] border border-[var(--border)] flex items-center justify-center text-[11px]">2</span>
          <span>Switch modes: Harmony, Contrast, or Bridge</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded bg-[var(--bg)] border border-[var(--border)] flex items-center justify-center text-[11px]">3</span>
          <span>Use filters to narrow by taste, cuisine, or category</span>
        </div>
      </div>
      <button
        onClick={dismiss}
        className="w-full py-2 bg-[var(--fg)] text-white text-xs font-semibold rounded-lg hover:opacity-90 transition-opacity"
      >
        Got it
      </button>
    </div>
  );
}
