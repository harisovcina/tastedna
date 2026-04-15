import { Link } from 'react-router-dom';

/**
 * Minimal top nav for sub-pages (profile, blueprint, public profile).
 * Shows the TasteDNA wordmark + helix mark as a link back to the root app.
 */
export function TopNav() {
  return (
    <div className="fixed top-4 left-4 sm:top-5 sm:left-5 z-40">
      <Link
        to="/"
        className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl
                   bg-white/70 backdrop-blur-md border border-[var(--border-light)]
                   text-[var(--fg)] hover:bg-white hover:border-[var(--border)]
                   shadow-sm transition-colors"
        aria-label="Back to TasteDNA home"
      >
        <svg width="18" height="26" viewBox="0 0 32 48" className="shrink-0">
          <line x1="4" y1="8" x2="28" y2="8" stroke="var(--border)" strokeWidth="0.7" strokeLinecap="round" />
          <line x1="4" y1="20" x2="28" y2="20" stroke="var(--border)" strokeWidth="0.7" strokeLinecap="round" />
          <line x1="4" y1="32" x2="28" y2="32" stroke="var(--border)" strokeWidth="0.7" strokeLinecap="round" />
          <line x1="4" y1="44" x2="28" y2="44" stroke="var(--border)" strokeWidth="0.7" strokeLinecap="round" />
          <circle cx="8" cy="8" r="2.5" fill="#e07a5f" />
          <circle cx="24" cy="8" r="2.5" fill="#81b29a" />
          <circle cx="10" cy="20" r="2.5" fill="#f2cc8f" />
          <circle cx="22" cy="20" r="2.5" fill="#c084fc" />
          <circle cx="8" cy="32" r="2.5" fill="#2a9d8f" />
          <circle cx="24" cy="32" r="2.5" fill="#e76f51" />
          <circle cx="10" cy="44" r="2.5" fill="#81b29a" />
          <circle cx="22" cy="44" r="2.5" fill="#e07a5f" />
        </svg>
        <span className="text-[14px] font-bold tracking-tight leading-none">
          Taste<span className="text-[var(--fg-muted)]">DNA</span>
        </span>
      </Link>
    </div>
  );
}
