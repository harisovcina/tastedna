/**
 * Toast notification renderer — mount once at the app root
 */

import { useToastStore } from '../../store/toastStore';
import { Check, X, Info } from 'lucide-react';

const ICON = {
  success: Check,
  error: X,
  info: Info,
} as const;

const COLORS = {
  success: 'bg-emerald-500',
  error: 'bg-red-500',
  info: 'bg-[var(--fg)]',
} as const;

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const removeToast = useToastStore((s) => s.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] flex flex-col items-center gap-2 pointer-events-none">
      {toasts.map((t) => {
        const Icon = ICON[t.type];
        const color = COLORS[t.type];
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-2.5 pl-3 pr-4 py-2.5
                       bg-white rounded-xl shadow-lg border border-[var(--border)]
                       animate-[toast-in_0.25s_ease-out]"
          >
            <div className={`w-5 h-5 rounded-full ${color} flex items-center justify-center shrink-0`}>
              <Icon size={11} className="text-white" strokeWidth={3} />
            </div>
            <span className="text-[13px] font-medium text-[var(--fg)]">{t.message}</span>
            <button
              onClick={() => removeToast(t.id)}
              className="ml-1 w-5 h-5 rounded-md flex items-center justify-center
                         text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--bg)] transition-colors shrink-0"
            >
              <X size={12} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
