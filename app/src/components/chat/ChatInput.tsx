import { useState, useRef, useCallback } from 'react';
import { Send } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { useChatStore } from '../../store/chatStore';

interface Props {
  onSend: (message: string) => void;
  disabled: boolean;
}

export function ChatInput({ onSend, disabled }: Props) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isPro = useFlavorStore((s) => s.isPro);
  const aiMessagesUsed = useChatStore((s) => s.aiMessagesUsed);
  const aiMessagesLimit = useChatStore((s) => s.aiMessagesLimit);
  const setShowPaywall = useFlavorStore((s) => s.setShowPaywall);

  const remaining = aiMessagesLimit - aiMessagesUsed;
  const atLimit = !isPro && remaining <= 0;

  const handleSend = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;

    if (atLimit) {
      setShowPaywall(true);
      return;
    }

    onSend(trimmed);
    setText('');
    // Refocus
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [text, disabled, atLimit, onSend, setShowPaywall]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend],
  );

  return (
    <div className="border-t border-[var(--border-light)] bg-white/80 backdrop-blur-sm px-3 py-2.5">
      {atLimit && (
        <button
          onClick={() => setShowPaywall(true)}
          className="w-full mb-2 px-3 py-2 rounded-xl text-[12px] font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 transition-colors text-center"
        >
          Daily free limit reached. Upgrade to Pro for unlimited AI chat.
        </button>
      )}
      <div className="flex items-end gap-2">
        <textarea
          ref={inputRef}
          data-chat-input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={atLimit ? 'Upgrade to continue...' : 'Ask about flavor pairings...'}
          disabled={disabled || atLimit}
          rows={1}
          className="flex-1 resize-none bg-[var(--hover-bg)] border border-[var(--border-light)] rounded-xl px-3 py-2.5 text-[13px] text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none focus:border-[var(--fg-muted)] transition-colors disabled:opacity-50"
          style={{ minHeight: '40px', maxHeight: '120px' }}
          onInput={(e) => {
            const el = e.currentTarget;
            el.style.height = 'auto';
            el.style.height = Math.min(el.scrollHeight, 120) + 'px';
          }}
        />
        <button
          onClick={handleSend}
          disabled={disabled || !text.trim() || atLimit}
          className="shrink-0 w-9 h-9 rounded-xl bg-[var(--fg)] text-white flex items-center justify-center hover:bg-[#111] transition-colors disabled:opacity-30 disabled:hover:bg-[var(--fg)]"
        >
          <Send size={14} />
        </button>
      </div>
      {!isPro && !atLimit && (
        <div className="mt-1.5 text-[11px] text-[var(--fg-dim)] text-center">
          {remaining} of {aiMessagesLimit} free messages left today
        </div>
      )}
    </div>
  );
}
