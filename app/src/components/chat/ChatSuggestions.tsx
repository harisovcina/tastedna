import { Bot } from 'lucide-react';

const CATEGORIES = [
  {
    title: 'Explore pairings',
    color: 'text-emerald-600',
    bg: 'bg-emerald-50',
    prompts: [
      'What pairs well with goat cheese?',
      'Surprising pairings for dark chocolate',
    ],
  },
  {
    title: 'Understand the science',
    color: 'text-blue-600',
    bg: 'bg-blue-50',
    prompts: [
      'Why do tomato and basil work together?',
      'What compound makes coffee and chocolate similar?',
    ],
  },
  {
    title: 'Get creative',
    color: 'text-amber-600',
    bg: 'bg-amber-50',
    prompts: [
      'Build a dessert around lavender',
      'Suggest a vegan umami flavor base',
    ],
  },
  {
    title: 'Compare & bridge',
    color: 'text-violet-600',
    bg: 'bg-violet-50',
    prompts: [
      'What bridges strawberry and black pepper?',
      'Compare lemon vs lime flavor profiles',
    ],
  },
];

interface Props {
  onSelect: (query: string) => void;
}

export function ChatSuggestions({ onSelect }: Props) {
  return (
    <div className="flex-1 overflow-y-auto px-4 py-5 hide-scrollbar">
      {/* Header */}
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center shadow-sm">
          <Bot size={16} className="text-white" />
        </div>
        <div>
          <h3 className="text-[13px] font-bold text-[var(--fg)] leading-tight">Flavor AI</h3>
          <p className="text-[11px] text-[var(--fg-muted)]">936 ingredients. Real compound data. Ask anything.</p>
        </div>
      </div>

      {/* Categorized suggestions */}
      <div className="space-y-3">
        {CATEGORIES.map((cat) => (
          <div key={cat.title}>
            <p className={`text-[10px] font-bold uppercase tracking-wider mb-1.5 px-0.5 ${cat.color}`}>
              {cat.title}
            </p>
            <div className="space-y-1">
              {cat.prompts.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => onSelect(prompt)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-[12px] text-[var(--fg)]
                             ${cat.bg} border border-transparent
                             hover:border-[var(--border)] hover:shadow-sm transition-all`}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
