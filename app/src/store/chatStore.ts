import { create } from 'zustand';
import { streamChat } from '../services/chatApi';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  isStreaming: boolean;
}

interface ChatStore {
  messages: ChatMessage[];
  isOpen: boolean;
  isLoading: boolean;
  toolInProgress: string | null;
  sessionId: string;
  aiMessagesUsed: number;
  aiMessagesLimit: number;

  openChat: (query?: string) => void;
  closeChat: () => void;
  addUserMessage: (content: string) => string;
  addAssistantMessage: () => string;
  appendToken: (id: string, token: string) => void;
  finalizeMessage: (id: string) => void;
  setToolInProgress: (toolName: string | null) => void;
  setIsLoading: (v: boolean) => void;
  clearChat: () => void;
  incrementUsage: () => void;

  /** Send the current conversation to the API — stream persists even if components unmount */
  sendChat: (labContext?: string) => void;
  /** Abort an in-flight stream */
  abortChat: () => void;
}

function getSessionId(): string {
  let id = sessionStorage.getItem('tastedna_chat_session');
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem('tastedna_chat_session', id);
  }
  return id;
}

function getDailyUsage(): number {
  try {
    const stored = localStorage.getItem('tastedna_ai_usage');
    if (!stored) return 0;
    const { count, date } = JSON.parse(stored);
    if (date !== new Date().toDateString()) return 0;
    return count as number;
  } catch {
    return 0;
  }
}

function setDailyUsage(count: number) {
  try {
    localStorage.setItem('tastedna_ai_usage', JSON.stringify({ count, date: new Date().toDateString() }));
  } catch { /* noop */ }
}

let msgCounter = 0;
function nextId(): string {
  return `msg_${Date.now()}_${msgCounter++}`;
}

/** Module-level abort controller — persists across component mounts/unmounts */
let activeAbort: AbortController | null = null;

export const useChatStore = create<ChatStore>((set, get) => ({
  messages: [],
  isOpen: false,
  isLoading: false,
  toolInProgress: null,
  sessionId: getSessionId(),
  aiMessagesUsed: getDailyUsage(),
  aiMessagesLimit: 5,

  openChat: (query) =>
    set((state) => {
      const updates: Partial<ChatStore> = { isOpen: true };
      if (query && query.trim()) {
        const id = nextId();
        updates.messages = [
          ...state.messages,
          { id, role: 'user', content: query.trim(), timestamp: Date.now(), isStreaming: false },
        ];
      }
      return updates;
    }),

  closeChat: () => set({ isOpen: false }),

  addUserMessage: (content) => {
    const id = nextId();
    set((state) => ({
      messages: [
        ...state.messages,
        { id, role: 'user', content, timestamp: Date.now(), isStreaming: false },
      ],
    }));
    return id;
  },

  addAssistantMessage: () => {
    const id = nextId();
    set((state) => ({
      messages: [
        ...state.messages,
        { id, role: 'assistant', content: '', timestamp: Date.now(), isStreaming: true },
      ],
    }));
    return id;
  },

  appendToken: (id, token) =>
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === id ? { ...m, content: m.content + token } : m,
      ),
    })),

  finalizeMessage: (id) =>
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === id ? { ...m, isStreaming: false } : m,
      ),
    })),

  setToolInProgress: (toolName) => set({ toolInProgress: toolName }),
  setIsLoading: (v) => set({ isLoading: v }),

  clearChat: () => set({ messages: [], toolInProgress: null, isLoading: false }),

  incrementUsage: () =>
    set((state) => {
      const next = state.aiMessagesUsed + 1;
      setDailyUsage(next);
      return { aiMessagesUsed: next };
    }),

  sendChat: (labContext?: string) => {
    const state = get();
    const chatMessages = state.messages
      .filter((m) => !m.isStreaming)
      .map((m) => ({ role: m.role, content: m.content }));

    if (chatMessages.length === 0) return;

    // Inject lab context into the first user message
    if (labContext) {
      const firstUserIdx = chatMessages.findIndex((m) => m.role === 'user');
      if (firstUserIdx >= 0) {
        chatMessages[firstUserIdx] = {
          ...chatMessages[firstUserIdx],
          content: `[Context: ${labContext}]\n\n${chatMessages[firstUserIdx].content}`,
        };
      }
    }

    set({ isLoading: true });
    get().incrementUsage();
    const assistantId = get().addAssistantMessage();

    // Abort any in-flight stream
    activeAbort?.abort();
    activeAbort = streamChat(chatMessages, state.sessionId, false, {
      onToken: (token) => {
        get().appendToken(assistantId, token);
      },
      onToolUse: (toolName) => {
        get().setToolInProgress(toolName);
      },
      onDone: () => {
        get().finalizeMessage(assistantId);
        set({ isLoading: false, toolInProgress: null });
        activeAbort = null;
      },
      onError: (_code, message) => {
        const s = get();
        if (_code === 'RATE_LIMITED') {
          s.appendToken(assistantId, 'You\'ve reached the daily free message limit. Upgrade to Pro for unlimited AI chat!');
        } else {
          s.appendToken(assistantId, `Sorry, something went wrong. Please try again. (${message})`);
        }
        s.finalizeMessage(assistantId);
        set({ isLoading: false, toolInProgress: null });
        activeAbort = null;
      },
    }, labContext);
  },

  abortChat: () => {
    activeAbort?.abort();
    activeAbort = null;
    set({ isLoading: false, toolInProgress: null });
  },
}));
