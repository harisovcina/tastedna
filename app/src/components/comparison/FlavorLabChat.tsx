import { useRef, useEffect, useCallback, useMemo, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { useChatStore } from '../../store/chatStore';
import { useFlavorStore } from '../../store/flavorStore';
import { generateBlueprintTitle } from '../../services/chatApi';
import { ChatMessage } from '../chat/ChatMessage';
import { ChatInput } from '../chat/ChatInput';
import type { Ingredient } from '../../types/flavor';

const TOOL_LABELS: Record<string, string> = {
  lookup_ingredient: 'Looking up ingredient...',
  get_top_pairings: 'Finding pairings...',
  compare_ingredients: 'Comparing ingredients...',
  find_bridges: 'Finding bridges...',
  search_by_criteria: 'Searching...',
  get_compound_info: 'Looking up compound...',
};

interface Props {
  /** Current ingredients in the Flavor Lab canvas */
  ingredients: Ingredient[];
}

/** Context-aware lab suggestions based on what's on the canvas */
function LabSuggestions({ ingredients, onSelect }: { ingredients: Ingredient[]; onSelect: (q: string) => void }) {
  const names = ingredients.map((i) => i.name);

  // Generate contextual suggestions based on lab contents
  const suggestions = [];

  if (ingredients.length === 0) {
    suggestions.push(
      { text: 'What pairs well with lavender?', color: '#8b5cf6' },
      { text: 'Show me goat cheese pairings', color: '#d97706' },
      { text: 'Find ingredients with bold umami', color: '#dc2626' },
    );
  } else if (ingredients.length === 1) {
    suggestions.push(
      { text: `What pairs best with ${names[0]}?`, color: '#d97706' },
      { text: `Why does ${names[0]} work in certain pairings?`, color: '#059669' },
      { text: `Find a contrasting ingredient for ${names[0]}`, color: '#7c3aed' },
    );
  } else {
    const pair = names.slice(0, 2).join(' and ');
    suggestions.push(
      { text: `What would bridge ${pair}?`, color: '#7c3aed' },
      { text: `Suggest a third ingredient for this palette`, color: '#059669' },
      { text: `Why do these ingredients work together?`, color: '#d97706' },
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-6">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
        style={{ background: 'linear-gradient(135deg, #fef3c7, #fde68a)', border: '1px solid #fcd34d' }}>
        <Sparkles size={18} className="text-amber-700" />
      </div>
      <p className="text-[12px] font-semibold text-[var(--fg)] mb-1">AI Flavor Assistant</p>
      <p className="text-[11px] text-[var(--fg-muted)] text-center mb-5 max-w-[220px] leading-relaxed">
        {ingredients.length === 0
          ? 'Ask me about ingredient pairings and compound connections.'
          : `I can see your ${ingredients.length} ingredient${ingredients.length !== 1 ? 's' : ''}. Ask me anything about them.`
        }
      </p>
      <div className="w-full space-y-1.5">
        {suggestions.map(({ text, color }) => (
          <button
            key={text}
            onClick={() => onSelect(text)}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left
                       bg-[var(--hover-bg)] border border-transparent
                       hover:border-[var(--border)] hover:shadow-sm
                       active:scale-[0.98] transition-all text-[11px] text-[var(--fg)]"
          >
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Inline AI chat for the Flavor Lab modal.
 * Uses the same chatStore as the main page chat but renders inline (not fixed position).
 */
export function FlavorLabChat({ ingredients }: Props) {
  const messagesRef = useRef<HTMLDivElement>(null);

  const messages = useChatStore((s) => s.messages);
  const isLoading = useChatStore((s) => s.isLoading);
  const toolInProgress = useChatStore((s) => s.toolInProgress);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages]);

  // Build context string describing current Flavor Lab ingredients
  const labContext = useMemo(() => {
    if (ingredients.length === 0) return undefined;
    const names = ingredients.map((i) => i.name).join(', ');
    return `The user is in Flavor Lab with these ingredients on their canvas: ${names}. When they ask about "these ingredients" or "my ingredients", refer to this list. Help them understand pairing connections, suggest additions to the palette, and explain compound relationships between these specific ingredients. Remember: TasteDNA is an exploration tool, not a recipe generator.`;
  }, [ingredients]);

  // Auto-send when new user message appears
  const lastSentRef = useRef<string | null>(null);
  useEffect(() => {
    if (messages.length === 0) return;
    const lastMsg = messages[messages.length - 1];
    if (lastMsg.role === 'user' && lastSentRef.current !== lastMsg.id) {
      lastSentRef.current = lastMsg.id;
      useChatStore.getState().sendChat(labContext);
    }
  }, [messages, labContext]);

  const handleSend = useCallback(
    (content: string) => {
      useChatStore.getState().addUserMessage(content);
    },
    [],
  );

  // Show "name this blueprint" prompt after enough conversation + ingredients
  const assistantMessages = messages.filter((m) => m.role === 'assistant' && !m.isStreaming);
  const showNamePrompt = ingredients.length >= 2 && assistantMessages.length >= 2;
  const [isNaming, setIsNaming] = useState(false);
  const [namedOnce, setNamedOnce] = useState(false);

  const handleNameBlueprint = useCallback(async () => {
    if (isNaming) return;
    setIsNaming(true);
    try {
      const title = await generateBlueprintTitle(ingredients.map((i) => i.name));
      if (title) {
        // Set the blueprint name in the parent ComparisonModal via the store isn't directly possible,
        // so we'll send it as a chat message from the assistant
        const store = useChatStore.getState();
        const id = store.addAssistantMessage();
        store.appendToken(id, `How about calling this blueprint **"${title}"**? You can edit the name anytime in the header above.`);
        store.finalizeMessage(id);
        setNamedOnce(true);
      }
    } finally {
      setIsNaming(false);
    }
  }, [ingredients, isNaming]);

  return (
    <div className="flex flex-col h-full">
      {messages.length === 0 ? (
        <LabSuggestions ingredients={ingredients} onSelect={handleSend} />
      ) : (
        <div ref={messagesRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-3 hide-scrollbar">
          {messages.map((m) => (
            <ChatMessage key={m.id} message={m} />
          ))}
          {isLoading && toolInProgress && (
            <div className="flex items-center gap-2 text-[11px] text-[var(--fg-muted)] pl-9">
              <Loader2 size={11} className="animate-spin" />
              {TOOL_LABELS[toolInProgress] || 'Searching flavor data...'}
            </div>
          )}
          {/* Name suggestion — appears once after conversation builds up */}
          {showNamePrompt && !isLoading && !namedOnce && (
            <button
              onClick={handleNameBlueprint}
              disabled={isNaming}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200/60 hover:bg-amber-100 active:scale-[0.98] transition-all ml-8"
            >
              {isNaming ? (
                <Loader2 size={12} className="animate-spin text-amber-600" />
              ) : (
                <Sparkles size={12} className="text-amber-600" />
              )}
              Name this blueprint
            </button>
          )}
        </div>
      )}

      <ChatInput onSend={handleSend} disabled={isLoading} />
    </div>
  );
}
