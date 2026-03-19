import { ChefHat, Search, Sparkles, FlaskConical, GitCompareArrows, MousePointerClick, SlidersHorizontal, ArrowRightLeft } from 'lucide-react';

const SUGGESTIONS = [
  {
    icon: Sparkles,
    text: 'What pairs well with goat cheese?',
    color: '#d97706',
  },
  {
    icon: FlaskConical,
    text: 'Why do tomato and basil work together?',
    color: '#059669',
  },
  {
    icon: GitCompareArrows,
    text: 'What bridges strawberry and black pepper?',
    color: '#7c3aed',
  },
  {
    icon: ChefHat,
    text: 'Build a dessert around lavender',
    color: '#e11d48',
  },
];

const ONBOARDING_STEPS = [
  { icon: MousePointerClick, label: 'Click an ingredient arc on the ring' },
  { icon: ArrowRightLeft, label: 'Switch modes: Harmony, Contrast, or Bridge' },
  { icon: SlidersHorizontal, label: 'Use filters to narrow by taste, cuisine, or category' },
];

interface Props {
  onSelect: (query: string) => void;
}

export function ChatSuggestions({ onSelect }: Props) {
  return (
    <div className="flex-1 overflow-y-auto px-5 py-6 hide-scrollbar flex flex-col">
      {/* Welcome + Onboarding merged */}
      <div className="text-center mb-5 mt-1">
        {/* Molecule-inspired icon cluster */}
        <div className="relative w-16 h-16 mx-auto mb-3">
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none" className="opacity-80">
            <circle cx="32" cy="28" r="6" fill="#f59e0b" opacity="0.9" />
            <circle cx="14" cy="42" r="4" fill="#10b981" opacity="0.7" />
            <circle cx="50" cy="42" r="4" fill="#8b5cf6" opacity="0.7" />
            <circle cx="32" cy="56" r="3.5" fill="#f43f5e" opacity="0.6" />
            <line x1="28" y1="32" x2="17" y2="40" stroke="#d1d5db" strokeWidth="1.2" strokeDasharray="3 2" />
            <line x1="36" y1="32" x2="47" y2="40" stroke="#d1d5db" strokeWidth="1.2" strokeDasharray="3 2" />
            <line x1="32" y1="34" x2="32" y2="53" stroke="#d1d5db" strokeWidth="1.2" strokeDasharray="3 2" />
            <line x1="18" y1="44" x2="29" y2="54" stroke="#d1d5db" strokeWidth="1" strokeDasharray="2 2" opacity="0.5" />
            <line x1="46" y1="44" x2="35" y2="54" stroke="#d1d5db" strokeWidth="1" strokeDasharray="2 2" opacity="0.5" />
          </svg>
        </div>

        <h3 className="text-[15px] font-bold text-[var(--fg)] leading-tight tracking-tight">
          Welcome to TasteDNA
        </h3>
        <p className="text-[11.5px] text-[var(--fg-muted)] mt-1.5 leading-relaxed max-w-[280px] mx-auto">
          Discover how ingredients connect through shared flavor compounds.
          Each arc is an ingredient — lines show shared compounds.
        </p>
      </div>

      {/* Quick-start steps */}
      <div className="mb-5 space-y-1.5 px-1">
        {ONBOARDING_STEPS.map(({ icon: Icon, label }, i) => (
          <div key={i} className="flex items-center gap-2.5">
            <span className="w-5 h-5 rounded bg-[var(--hover-bg)] border border-[var(--border-light)] flex items-center justify-center text-[11px] font-semibold text-[var(--fg-muted)] shrink-0">
              {i + 1}
            </span>
            <span className="text-[11px] text-[var(--fg-muted)] leading-snug">{label}</span>
          </div>
        ))}
      </div>

      {/* Divider */}
      <div className="flex items-center gap-2 mb-4 px-1">
        <div className="h-px flex-1 bg-[var(--border-light)]" />
        <span className="text-[11px] text-[var(--fg-dim)] font-medium uppercase tracking-wider">or ask me anything</span>
        <div className="h-px flex-1 bg-[var(--border-light)]" />
      </div>

      {/* Suggestion chips */}
      <div className="space-y-1.5">
        {SUGGESTIONS.map(({ icon: Icon, text, color }) => (
          <button
            key={text}
            onClick={() => onSelect(text)}
            className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left
                       bg-[var(--hover-bg)] border border-transparent
                       hover:border-[var(--border)] hover:shadow-sm
                       active:scale-[0.98] transition-all group"
          >
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-110"
              style={{ backgroundColor: color + '12' }}
            >
              <Icon size={13} style={{ color }} />
            </div>
            <span className="text-[12px] text-[var(--fg)] leading-snug">{text}</span>
          </button>
        ))}
      </div>

      {/* Search bar hint */}
      <div className="mt-auto pt-5">
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--hover-bg)] opacity-60">
          <Search size={11} className="text-[var(--fg-dim)] shrink-0" />
          <p className="text-[11px] text-[var(--fg-dim)] leading-relaxed">
            <span className="font-medium">Tip:</span> Use the search bar above to jump to any ingredient on the chord diagram
          </p>
        </div>
      </div>
    </div>
  );
}
