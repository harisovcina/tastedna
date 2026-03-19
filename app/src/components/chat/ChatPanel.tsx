import { useRef, useEffect, useCallback } from 'react';
import gsap from 'gsap';
import { X, Loader2 } from 'lucide-react';
import { useChatStore } from '../../store/chatStore';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { ChatSuggestions } from './ChatSuggestions';

const TOOL_LABELS: Record<string, string> = {
  lookup_ingredient: 'Looking up ingredient...',
  get_top_pairings: 'Finding pairings...',
  compare_ingredients: 'Comparing ingredients...',
  find_bridges: 'Finding bridges...',
  search_by_criteria: 'Searching...',
  get_compound_info: 'Looking up compound...',
};

export function ChatPanel() {
  const panelRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  const isOpen = useChatStore((s) => s.isOpen);
  const messages = useChatStore((s) => s.messages);
  const isLoading = useChatStore((s) => s.isLoading);
  const toolInProgress = useChatStore((s) => s.toolInProgress);
  const closeChat = useChatStore((s) => s.closeChat);
  const clearChat = useChatStore((s) => s.clearChat);

  // Animate open/close
  useEffect(() => {
    if (!panelRef.current) return;
    const panel = panelRef.current;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = prefersReduced ? 0 : 0.35;

    if (isOpen) {
      if (tlRef.current) tlRef.current.kill();
      const tl = gsap.timeline();
      tl.fromTo(
        panel,
        { opacity: 0, scale: 0.92, y: 20 },
        { opacity: 1, scale: 1, y: 0, duration: dur, ease: 'power3.out' },
      );
      tlRef.current = tl;
    } else {
      if (tlRef.current) tlRef.current.kill();
      gsap.to(panel, { opacity: 0, scale: 0.92, y: 20, duration: dur * 0.6, ease: 'power2.in' });
    }
  }, [isOpen]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages]);

  // Auto-send first message if opened with a query
  const lastSentRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen || messages.length === 0) return;
    const lastMsg = messages[messages.length - 1];
    if (lastMsg.role === 'user' && lastSentRef.current !== lastMsg.id) {
      lastSentRef.current = lastMsg.id;
      useChatStore.getState().sendChat();
    }
  }, [isOpen, messages]);

  // Close on escape
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeChat();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, closeChat]);

  const handleSend = useCallback(
    (content: string) => {
      useChatStore.getState().addUserMessage(content);
    },
    [],
  );

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      className="fixed bottom-20 right-6 z-[150] w-[min(420px,calc(100vw-32px))] flex flex-col
                 bg-[var(--bg-panel)] rounded-2xl shadow-2xl border border-[var(--border)]
                 overflow-hidden"
      style={{ height: 'min(520px, calc(100vh - 120px))', opacity: 0 }}
      role="dialog"
      aria-label="TasteDNA AI Chat"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-light)] bg-white/80 backdrop-blur-sm shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          <span className="text-[13px] font-semibold text-[var(--fg)]">TasteDNA AI</span>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              onClick={() => clearChat()}
              className="px-2.5 py-1.5 rounded-lg text-[11px] text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
            >
              Clear
            </button>
          )}
          <button
            onClick={closeChat}
            className="p-1.5 rounded-lg text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Messages */}
      {messages.length === 0 ? (
        <ChatSuggestions onSelect={handleSend} />
      ) : (
        <div ref={messagesRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4 hide-scrollbar">
          {messages.map((m) => (
            <ChatMessage key={m.id} message={m} />
          ))}
          {/* Tool progress indicator */}
          {isLoading && toolInProgress && (
            <div className="flex items-center gap-2 text-[12px] text-[var(--fg-muted)] pl-9">
              <Loader2 size={12} className="animate-spin" />
              {TOOL_LABELS[toolInProgress] || 'Searching flavor data...'}
            </div>
          )}
        </div>
      )}

      {/* Input */}
      <ChatInput onSend={handleSend} disabled={isLoading} />
    </div>
  );
}
