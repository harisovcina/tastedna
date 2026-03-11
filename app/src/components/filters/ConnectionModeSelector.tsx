import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Blend, Contrast, GitBranch, Layers, Wind } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import type { ConnectionMode } from '../../types/flavor';

gsap.registerPlugin(useGSAP);

const MODES: {
  id: ConnectionMode;
  label: string;
  icon: typeof Blend;
  color: string;
  desc: string;
}[] = [
  { id: 'all', label: 'All', icon: Layers, color: '#6b7280', desc: 'Every connection' },
  { id: 'harmony', label: 'Harmony', icon: Blend, color: '#e07a5f', desc: 'High compound overlap' },
  { id: 'contrast', label: 'Contrast', icon: Contrast, color: '#264653', desc: 'Low overlap, high interest' },
  { id: 'bridge', label: 'Bridge', icon: GitBranch, color: '#81b29a', desc: 'Medium overlap connectors' },
  { id: 'aroma', label: 'Aroma', icon: Wind, color: '#c084fc', desc: 'Aromatic compound overlap' },
];

export function ConnectionModeSelector() {
  const activeMode = useFlavorStore((s) => s.activeFilters.connectionMode);
  const setConnectionMode = useFlavorStore((s) => s.setConnectionMode);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!barRef.current || !indicatorRef.current) return;
    const btn = barRef.current.querySelector(`[data-mode="${activeMode}"]`) as HTMLElement | null;
    if (!btn) return;
    gsap.to(indicatorRef.current, {
      x: btn.offsetLeft,
      width: btn.offsetWidth,
      duration: 0.3,
      ease: 'power3.out',
    });
  }, { scope: barRef, dependencies: [activeMode] });

  return (
    <div className="flex flex-col gap-1.5">
      <div
        ref={barRef}
        className="relative flex bg-white/60 backdrop-blur-sm border border-[var(--border)] rounded-xl p-1"
      >
        <div
          ref={indicatorRef}
          className="absolute top-1 bottom-1 rounded-lg bg-[var(--fg)] transition-none"
          style={{ width: 0 }}
        />
        {MODES.map((mode) => {
          const Icon = mode.icon;
          const isActive = activeMode === mode.id;
          return (
            <button
              key={mode.id}
              data-mode={mode.id}
              onClick={() => setConnectionMode(mode.id)}
              className={`relative z-[1] flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[11px] font-semibold transition-colors ${
                isActive ? 'text-white' : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <Icon size={13} />
              <span className="hidden sm:inline">{mode.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
