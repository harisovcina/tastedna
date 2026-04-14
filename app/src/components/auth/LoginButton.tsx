/**
 * Login button component
 * Redirects to Google OAuth (or dev-login in development)
 */

import { LogIn } from 'lucide-react';
import { API_BASE } from '../../lib/constants';

export function LoginButton() {
  const handleLogin = () => {
    window.location.href = `${API_BASE}/api/auth/google`;
  };

  return (
    <button
      onClick={handleLogin}
      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full
                 bg-white/70 backdrop-blur-md border border-[var(--border)]
                 text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-muted)]
                 shadow-sm transition-colors text-xs font-medium"
    >
      <LogIn size={14} />
      <span>Log in</span>
    </button>
  );
}
