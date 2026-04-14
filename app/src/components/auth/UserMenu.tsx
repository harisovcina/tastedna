/**
 * User menu component
 * Shows user avatar and dropdown menu
 */

import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore, type User } from '../../store/authStore.js';
import { LogOut, User as UserIcon, Settings, BookmarkPlus } from 'lucide-react';

interface UserMenuProps {
  user: User;
}

export function UserMenu({ user }: UserMenuProps) {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const logout = useAuthStore((state) => state.logout);

  // Close menu on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleLogout = async () => {
    await logout();
    setIsOpen(false);
  };

  const displayName = user.displayName || user.username;
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);

  return (
    <div className="relative" ref={menuRef}>
      {/* Avatar button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full
                   bg-white/70 backdrop-blur-md border border-[var(--border)]
                   text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-muted)]
                   shadow-sm transition-colors text-xs font-medium"
        aria-label="User menu"
      >
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="w-6 h-6 rounded-full object-cover"
          />
        ) : (
          <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center text-white text-[11px] font-bold">
            {initials}
          </div>
        )}
        <span className="text-xs font-medium text-[var(--fg)] hidden sm:block">
          {displayName}
        </span>
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-56 bg-white border border-[var(--border)] rounded-xl shadow-xl overflow-hidden z-50">
          {/* User info */}
          <div className="px-4 py-3 border-b border-[var(--border)]">
            <div className="font-medium text-[var(--fg)]">{displayName}</div>
            <div className="text-sm text-[var(--fg-muted)]">@{user.username}</div>
          </div>

          {/* Menu items */}
          <div className="py-1">
            <button
              onClick={() => {
                navigate('/profile');
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[var(--fg)] hover:bg-[var(--bg-panel)] transition-colors text-left"
            >
              <UserIcon size={16} />
              <span>Profile</span>
            </button>

            <button
              onClick={() => {
                navigate('/profile?tab=blueprints');
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[var(--fg)] hover:bg-[var(--bg-panel)] transition-colors text-left"
            >
              <BookmarkPlus size={16} />
              <span>My Blueprints</span>
            </button>

            <button
              onClick={() => {
                navigate('/profile?tab=settings');
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[var(--fg)] hover:bg-[var(--bg-panel)] transition-colors text-left"
            >
              <Settings size={16} />
              <span>Settings</span>
            </button>
          </div>

          {/* Logout */}
          <div className="border-t border-[var(--border)] py-1">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg-panel)] transition-colors text-left"
            >
              <LogOut size={16} />
              <span>Log out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
