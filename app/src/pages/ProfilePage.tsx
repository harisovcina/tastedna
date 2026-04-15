import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useBlueprintStore } from '../store/blueprintStore';
import { useFlavorStore } from '../store/flavorStore';
import { ComparisonModal } from '../components/comparison/ComparisonModal';
import { TopNav } from '../components/ui/TopNav';
import { getIngredientImageUrl } from '../utils/ingredientImage';
import { groupColor } from '../utils/colors';
import { getFoodGroup } from '../utils/foodGroups';
import { GLASS_STYLE, BANNER_PRESETS, getBannerGradient, API_BASE } from '../lib/constants';
import { toast } from '../store/toastStore';
import {
  ArrowLeft,
  User as UserIcon,
  BookOpen,
  Settings,
  Mail,
  Calendar,
  AtSign,
  Pencil,
  FlaskConical,
  Lock,
  Bell,
  Palette,
  LogOut,
  ChevronRight,
  Dna,
  Check,
  X,
  Eye,
  Trash2,
  ExternalLink,
  Sparkles,
  MessageCircle,
  GitFork,
} from 'lucide-react';

type Tab = 'profile' | 'blueprints' | 'settings';

const NAV_ITEMS: { id: Tab; label: string; icon: typeof UserIcon }[] = [
  { id: 'profile', label: 'My Profile', icon: UserIcon },
  { id: 'blueprints', label: 'Blueprints', icon: FlaskConical },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const flavorLabOpen = useFlavorStore((s) => s.flavorLabOpen);
  const setFlavorLabOpen = useFlavorStore((s) => s.setFlavorLabOpen);
  const flavorDataLoaded = useFlavorStore((s) => s.ingredients.length > 0);
  const [searchParams] = useSearchParams();
  const tabParam = (searchParams.get('tab') as Tab) || 'profile';
  const [activeTab, setActiveTab] = useState<Tab>(tabParam);

  // Sync tab with URL param when it changes
  useEffect(() => {
    if (['profile', 'blueprints', 'settings'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  if (!user) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex items-center justify-center">
        <div
          className="text-center p-10 rounded-2xl"
          style={{
            background: 'rgba(255,255,255,0.75)',
            backdropFilter: 'blur(24px) saturate(1.8)',
            WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.04)',
          }}
        >
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center mx-auto mb-4">
            <Lock size={20} className="text-white" />
          </div>
          <p className="text-[var(--fg-muted)] mb-5 text-sm">Sign in to view your profile.</p>
          <button
            onClick={() => navigate('/')}
            className="px-5 py-2.5 rounded-xl bg-[var(--fg)] text-white text-sm font-medium hover:opacity-90 transition-opacity"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  const displayName = user.displayName || user.username;
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <TopNav />

      {/* Subtle background texture */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, var(--fg) 0.5px, transparent 0)`,
          backgroundSize: '24px 24px',
        }}
      />

      <div className="relative max-w-[1100px] mx-auto px-4 sm:px-6 pt-16 sm:pt-20 pb-6 sm:pb-8 flex flex-col md:flex-row gap-6 md:gap-8 animate-fade-in">
        {/* ── Left Sidebar ── */}
        <aside className="w-full md:w-[260px] md:shrink-0">
          {/* Back button */}
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl mb-8
                       text-[var(--fg-muted)] hover:text-[var(--fg)]
                       transition-colors text-xs font-medium group"
          >
            <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-0.5" />
            Back to TasteDNA
          </button>

          {/* User card — desktop only */}
          <div
            className="hidden md:block rounded-2xl p-5 mb-6"
            style={GLASS_STYLE}
          >
            <div className="flex items-center gap-3.5">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover ring-2 ring-white shadow-sm"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center text-white text-sm font-bold ring-2 ring-white shadow-sm">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{displayName}</div>
                <div className="text-[11px] text-[var(--fg-dim)] truncate">@{user.username}</div>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex md:flex-col gap-1 overflow-x-auto hide-scrollbar">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 md:gap-3 px-4 py-2.5 rounded-xl text-[13px] font-medium whitespace-nowrap transition-all md:w-full
                    ${isActive
                      ? 'bg-[var(--fg)] text-white shadow-sm'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-white/60'
                    }`}
                >
                  <Icon size={16} strokeWidth={isActive ? 2.2 : 1.8} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Logout — desktop only */}
          <div className="hidden md:block mt-8 pt-6 border-t border-[var(--border-light)]">
            <button
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-[13px] font-medium
                         text-[var(--fg-dim)] hover:text-red-600 hover:bg-red-50 transition-all"
            >
              <LogOut size={16} strokeWidth={1.8} />
              Log out
            </button>
          </div>
        </aside>

        {/* ── Main Content ── */}
        <main className="flex-1 min-w-0">
          {activeTab === 'profile' && <ProfileTab user={user} initials={initials} />}
          {activeTab === 'blueprints' && <BlueprintsTab />}
          {activeTab === 'settings' && <SettingsTab user={user} />}

          {/* Mobile logout */}
          <button
            onClick={async () => { await logout(); navigate('/'); }}
            className="md:hidden w-full flex items-center justify-center gap-2 mt-8 mb-4 py-3 rounded-xl
                       text-[13px] font-medium text-red-500 active:bg-red-50 transition-colors"
          >
            <LogOut size={15} strokeWidth={1.8} />
            Log out
          </button>
        </main>
      </div>

      {/* Flavor Lab modal — wait for flavor data */}
      {flavorLabOpen && flavorDataLoaded &&
        createPortal(<ComparisonModal onClose={() => setFlavorLabOpen(false)} />, document.body)}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Profile Tab
   ───────────────────────────────────────────── */

function ProfileTab({ user, initials }: { user: NonNullable<ReturnType<typeof useAuthStore.getState>['user']>; initials: string }) {
  const displayName = user.displayName || user.username;
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const blueprintCount = useBlueprintStore((s) => s.blueprints.length);
  const memberSince = new Date(user.createdAt).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  // Banner picker state
  const [bannerPickerOpen, setBannerPickerOpen] = useState(false);

  // Username editing state
  const [editingUsername, setEditingUsername] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState(user.username);
  const [usernameError, setUsernameError] = useState('');
  const usernameRef = useRef<HTMLInputElement>(null);

  // Bio editing state
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState(user.bio || '');
  const bioRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editingUsername && usernameRef.current) {
      usernameRef.current.focus();
      usernameRef.current.select();
    }
  }, [editingUsername]);

  useEffect(() => {
    if (editingBio && bioRef.current) {
      bioRef.current.focus();
      bioRef.current.setSelectionRange(bioRef.current.value.length, bioRef.current.value.length);
    }
  }, [editingBio]);

  const saveBio = async () => {
    await updateProfile({ bio: bioDraft });
    setEditingBio(false);
    toast.success('Bio updated');
  };

  const saveUsername = async () => {
    const cleaned = usernameDraft.toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!/^[a-z][a-z0-9_]{2,49}$/.test(cleaned)) {
      setUsernameError('3-50 chars, starts with letter, lowercase only');
      return;
    }
    if (cleaned === user.username) {
      setEditingUsername(false);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleaned }),
      });
      if (!res.ok) {
        const data = await res.json();
        setUsernameError(data.error || 'Failed to update');
        return;
      }
      const updated = await res.json();
      useAuthStore.getState().setUser(updated);
      setUsernameError('');
      setEditingUsername(false);
      toast.success('Username updated');
    } catch {
      setUsernameError('Failed to update username');
    }
  };

  const saveBanner = async (id: string) => {
    await updateProfile({ bannerStyle: id });
    setBannerPickerOpen(false);
    toast.success('Banner updated');
  };

  return (
    <div className="space-y-6">
      <SectionHeader title="My Profile" subtitle="Your TasteDNA identity" />

      {/* Hero card */}
      <div
        className="rounded-2xl overflow-hidden"
        style={GLASS_STYLE}
      >
        {/* Gradient banner */}
        <div className="h-[96px] relative group">
          <div
            className="absolute inset-0 transition-all duration-300"
            style={{ background: getBannerGradient(user.bannerStyle) }}
          />
          <button
            onClick={() => setBannerPickerOpen(!bannerPickerOpen)}
            className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/20 hover:bg-black/30
                       flex items-center justify-center text-white/80 hover:text-white
                       transition-all opacity-0 group-hover:opacity-100"
          >
            <Palette size={14} />
          </button>

          {/* Banner color picker */}
          {bannerPickerOpen && (
            <div className="absolute top-12 right-3 flex gap-1.5 p-2 rounded-xl bg-white shadow-lg border border-[var(--border-light)]">
              {BANNER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => saveBanner(preset.id)}
                  className={`w-7 h-7 rounded-lg transition-transform hover:scale-110 ${
                    user.bannerStyle === preset.id ? 'ring-2 ring-white ring-offset-2 ring-offset-black/10 scale-110' : ''
                  }`}
                  style={{ background: preset.gradient }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Avatar + info */}
        <div className="px-7 pb-7">
          <div className="flex items-end gap-5 -mt-4 mb-6 relative z-10">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-2xl object-cover ring-4 ring-white shadow-lg"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center text-white text-2xl font-bold ring-4 ring-white shadow-lg">
                {initials}
              </div>
            )}
            <div className="self-end">
              <h2 className="text-xl font-bold leading-none">{displayName}</h2>
              <p className="text-[13px] text-[var(--fg-dim)] font-mono mt-1">@{user.username}</p>
            </div>
          </div>

          {/* Info grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <InfoRow icon={Mail} label="Email" value={user.email} />
            {editingUsername ? (
              <div className="flex items-center gap-3 py-2.5 px-3.5 rounded-xl bg-[var(--bg)]/60">
                <AtSign size={15} className="text-[var(--fg-dim)] shrink-0" strokeWidth={1.8} />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold tracking-[0.15em] uppercase text-[var(--fg-dim)]">Username</div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <input
                      value={usernameDraft}
                      onChange={(e) => { setUsernameDraft(e.target.value.toLowerCase()); setUsernameError(''); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') saveUsername(); if (e.key === 'Escape') setEditingUsername(false); }}
                      className="text-[13px] font-mono bg-white border border-[var(--border-light)] rounded-lg px-2 py-0.5 w-full
                                 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
                    />
                    <button onClick={saveUsername} className="w-5 h-5 shrink-0 rounded-md bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center text-white transition-colors">
                      <Check size={10} />
                    </button>
                    <button onClick={() => { setEditingUsername(false); setUsernameError(''); }} className="w-5 h-5 shrink-0 rounded-md bg-[var(--bg)] hover:bg-[var(--border-light)] flex items-center justify-center text-[var(--fg-dim)] transition-colors">
                      <X size={10} />
                    </button>
                  </div>
                  {usernameError && <p className="text-[11px] text-red-500 mt-1">{usernameError}</p>}
                </div>
              </div>
            ) : (
              <button
                onClick={() => { setUsernameDraft(user.username); setEditingUsername(true); }}
                className="flex items-center gap-3 py-2.5 px-3.5 rounded-xl bg-[var(--bg)]/60 text-left group"
              >
                <AtSign size={15} className="text-[var(--fg-dim)] shrink-0" strokeWidth={1.8} />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold tracking-[0.15em] uppercase text-[var(--fg-dim)]">Username</div>
                  <div className="text-[13px] font-mono truncate">@{user.username}</div>
                </div>
                <Pencil size={12} className="text-[var(--fg-dim)] shrink-0" />
              </button>
            )}
            <InfoRow icon={Calendar} label="Member since" value={memberSince} />
            <InfoRow icon={Dna} label="Blueprints" value={`${blueprintCount} created`} />
          </div>

          {/* Bio */}
          <div className="mt-6 pt-5 border-t border-[var(--border-light)]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold tracking-[0.15em] uppercase text-[var(--fg-dim)]">Bio</span>
              {!editingBio ? (
                <button
                  onClick={() => { setBioDraft(user.bio || ''); setEditingBio(true); }}
                  className="text-[11px] text-amber-600 hover:text-amber-700 font-medium transition-colors"
                >
                  Edit
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={saveBio}
                    className="w-6 h-6 rounded-lg bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center text-white transition-colors"
                  >
                    <Check size={12} />
                  </button>
                  <button
                    onClick={() => setEditingBio(false)}
                    className="w-6 h-6 rounded-lg bg-[var(--bg)] hover:bg-[var(--border-light)] flex items-center justify-center text-[var(--fg-dim)] transition-colors"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>
            {editingBio ? (
              <textarea
                ref={bioRef}
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && e.metaKey) saveBio(); if (e.key === 'Escape') setEditingBio(false); }}
                placeholder="Tell the world what flavors inspire you..."
                maxLength={280}
                rows={3}
                className="w-full text-[13px] leading-relaxed bg-[var(--bg)] border border-[var(--border-light)] rounded-xl px-3.5 py-2.5 resize-none
                           focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
              />
            ) : (
              <p className="text-[13px] text-[var(--fg-muted)] leading-relaxed">
                {user.bio || <span className="italic text-[var(--fg-dim)]">Tell the world what flavors inspire you...</span>}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Blueprints Tab
   ───────────────────────────────────────────── */

function BlueprintsTab() {
  const navigate = useNavigate();
  const blueprints = useBlueprintStore((s) => s.blueprints);
  const deleteBlueprint = useBlueprintStore((s) => s.deleteBlueprint);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const setComparisonSet = useFlavorStore((s) => s.setComparisonSet);
  const setFlavorLabOpen = useFlavorStore((s) => s.setFlavorLabOpen);
  const openBlueprint = (bp: typeof blueprints[0]) => {
    setComparisonSet(bp.ingredientIds);
    setFlavorLabOpen(true);
  };

  const handleDelete = (id: string) => {
    deleteBlueprint(id);
    toast.success('Blueprint deleted');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Blueprints"
        subtitle={blueprints.length > 0
          ? `${blueprints.length} saved flavor combination${blueprints.length !== 1 ? 's' : ''}`
          : 'Your saved flavor combinations'}
      />

      {blueprints.length === 0 ? (
        /* ── Empty state ── */
        <div
          className="rounded-2xl overflow-hidden"
          style={GLASS_STYLE}
        >
          {/* Decorative top strip */}
          <div className="h-1.5 flex">
            {['#e07a5f','#81b29a','#2a9d8f','#f2cc8f','#c084fc','#e76f51'].map((c, i) => (
              <div key={i} className="flex-1" style={{ backgroundColor: c, opacity: 0.6 }} />
            ))}
          </div>

          <div className="px-8 py-14 text-center">
            <div className="relative w-20 h-20 mx-auto mb-6">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-amber-400/20 to-orange-400/20 animate-pulse" />
              <div className="relative w-full h-full rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200/40 flex items-center justify-center">
                <FlaskConical size={32} className="text-amber-500" />
              </div>
            </div>

            <h3 className="text-lg font-bold mb-2">Your lab is empty</h3>
            <p className="text-[13px] text-[var(--fg-muted)] max-w-xs mx-auto leading-relaxed mb-6">
              Combine ingredients in the Flavor Lab, then save them as blueprints to revisit, share, and remix.
            </p>

            <button
              onClick={() => { navigate('/'); }}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl
                         bg-[var(--fg)] text-white text-[13px] font-semibold
                         hover:opacity-90 active:scale-[0.97] transition-all shadow-lg shadow-black/10"
            >
              <Sparkles size={15} />
              Start creating
            </button>
          </div>
        </div>
      ) : (
        /* ── Blueprint cards ── */
        <div className="space-y-4">
          {blueprints.map((bp) => {
            const ingredients = bp.ingredientIds
              .map((id) => ingredientMap.get(id))
              .filter(Boolean) as { id: string; name: string; category: string }[];
            const harmony = bp.metadata?.overallHarmony ?? 0;
            const conn = bp.metadata?.connectionSummary;
            const total = conn?.total ?? 0;
            const harmonyPct = Math.round(harmony * 100);
            const created = new Date(bp.createdAt).toLocaleDateString('en-US', {
              month: 'short', day: 'numeric',
            });
            return (
              <div
                key={bp.id}
                className="rounded-2xl overflow-hidden
                           hover:shadow-lg transition-all duration-200"
                style={{
                  background: 'rgba(255,255,255,0.85)',
                  backdropFilter: 'blur(24px) saturate(1.8)',
                  WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
                  boxShadow: '0 4px 24px rgba(0,0,0,0.05), 0 0 0 1px rgba(0,0,0,0.03)',
                }}
              >
                {/* Harmony accent bar */}
                <div className="h-1 relative overflow-hidden bg-[var(--border-light)]">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all duration-500"
                    style={{ width: `${Math.max(harmonyPct, 4)}%` }}
                  />
                </div>

                <div className="p-5">
                  {/* Top: title + actions — stacks on mobile, side-by-side on sm+ */}
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
                    <div className="min-w-0">
                      <h3 className="text-[16px] font-bold truncate leading-tight">{bp.title}</h3>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-[var(--fg-dim)] font-mono">
                        <span>{created}</span>
                        {bp.viewCount > 0 && (
                          <>
                            <span className="text-[var(--border)]">/</span>
                            <span className="flex items-center gap-0.5"><Eye size={11} /> {bp.viewCount}</span>
                          </>
                        )}
                        {bp.forkCount > 0 && (
                          <>
                            <span className="text-[var(--border)]">/</span>
                            <span className="flex items-center gap-0.5"><GitFork size={11} /> {bp.forkCount}</span>
                          </>
                        )}
                        {(bp.commentCount ?? 0) > 0 && (
                          <>
                            <span className="text-[var(--border)]">/</span>
                            <span className="flex items-center gap-0.5"><MessageCircle size={11} /> {bp.commentCount}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Action buttons — equal-width row on mobile, inline on sm+ */}
                    <div className="flex items-center gap-1.5 w-full sm:w-auto sm:shrink-0">
                      <button
                        onClick={() => openBlueprint(bp)}
                        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg
                                   border border-[var(--border)] bg-white/60 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700
                                   text-[11px] font-semibold text-[var(--fg-muted)] transition-colors
                                   active:scale-[0.97]"
                        title="Open in Flavor Lab"
                      >
                        <FlaskConical size={13} />
                        Lab
                      </button>
                      {bp.userId && (
                        <button
                          onClick={() => navigate(`/b/${bp.id}`)}
                          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg
                                     border border-[var(--border)] bg-white/60 hover:bg-[var(--hover-bg)] hover:border-[var(--fg-muted)] hover:text-[var(--fg)]
                                     text-[11px] font-semibold text-[var(--fg-muted)] transition-colors
                                     active:scale-[0.97]"
                          title="Open blueprint page"
                        >
                          <ExternalLink size={13} />
                          Page
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(bp.id)}
                        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg
                                   border border-[var(--border)] bg-white/60 hover:bg-red-50 hover:border-red-300 hover:text-red-600
                                   text-[11px] font-semibold text-[var(--fg-muted)] transition-colors
                                   active:scale-[0.97]"
                        title="Delete blueprint"
                      >
                        <Trash2 size={13} className="text-red-500" />
                        Delete
                      </button>
                    </div>
                  </div>

                  {/* Ingredient avatars */}
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex -space-x-2.5">
                      {ingredients.slice(0, 7).map((ing) => {
                        const color = groupColor(getFoodGroup(ing.category).groupId);
                        return (
                          <img
                            key={ing.id}
                            src={getIngredientImageUrl(ing.name)}
                            alt={ing.name}
                            className="w-9 h-9 rounded-full object-cover shadow-sm"
                            style={{ border: `2.5px solid white`, outline: `1.5px solid ${color}30` }}
                          />
                        );
                      })}
                      {ingredients.length > 7 && (
                        <div
                          className="w-9 h-9 rounded-full bg-[var(--bg)] flex items-center justify-center
                                     text-[12px] font-bold text-[var(--fg-dim)] shadow-sm"
                          style={{ border: '2.5px solid white' }}
                        >
                          +{ingredients.length - 7}
                        </div>
                      )}
                    </div>
                    <span className="text-[12px] text-[var(--fg-dim)]">
                      {ingredients.length} ingredient{ingredients.length !== 1 ? 's' : ''}
                    </span>
                  </div>

                  {/* Stats row: harmony ring + connection breakdown */}
                  <div className="flex items-center gap-5">
                    {/* Harmony ring */}
                    <div className="flex items-center gap-2.5">
                      <div className="relative w-10 h-10">
                        <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                          <circle cx="18" cy="18" r="15" fill="none" stroke="var(--border-light)" strokeWidth="3" />
                          <circle
                            cx="18" cy="18" r="15" fill="none"
                            stroke="url(#harmony-grad)"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeDasharray={`${harmonyPct * 0.94} 100`}
                          />
                          <defs>
                            <linearGradient id="harmony-grad" x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor="#10b981" />
                              <stop offset="100%" stopColor="#f59e0b" />
                            </linearGradient>
                          </defs>
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-[11px] font-bold">{harmonyPct}</span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[12px] font-semibold">Harmony</div>
                        <div className="text-[11px] text-[var(--fg-dim)]">{total} connections</div>
                      </div>
                    </div>

                    {/* Connection type dots */}
                    {conn && (
                      <div className="flex items-center gap-2 ml-auto">
                        {conn.harmony > 0 && <ConnectionDot color="#10b981" count={conn.harmony} label="Harmony" />}
                        {conn.contrast > 0 && <ConnectionDot color="#6366f1" count={conn.contrast} label="Contrast" />}
                        {conn.bridge > 0 && <ConnectionDot color="#f59e0b" count={conn.bridge} label="Bridge" />}
                        {conn.classic > 0 && <ConnectionDot color="#ef4444" count={conn.classic} label="Classic" />}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Small colored dot with count for connection types */
function ConnectionDot({ color, count, label }: { color: string; count: number; label: string }) {
  return (
    <div className="group/dot relative flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[var(--bg)] transition-colors">
      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
      <span className="text-[12px] font-mono font-semibold text-[var(--fg-muted)]">{count}</span>
      <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5
                        px-2 py-1 rounded-md bg-[var(--fg)] text-white text-[11px] font-medium
                        whitespace-nowrap opacity-0 group-hover/dot:opacity-100 transition-opacity z-50 shadow-lg">
        {count} {label}
      </span>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Settings Tab
   ───────────────────────────────────────────── */

function SettingsTab({ user }: { user: NonNullable<ReturnType<typeof useAuthStore.getState>['user']> }) {
  return (
    <div className="space-y-6">
      <SectionHeader title="Settings" subtitle="Manage your account preferences" />

      {/* Account section */}
      <SettingsSection title="Account">
        <SettingsRow
          icon={Mail}
          label="Email"
          value={user.email}
          badge="Google"
        />
        <SettingsRow
          icon={AtSign}
          label="Username"
          value={`@${user.username}`}
          action="Change"
        />
        <SettingsRow
          icon={Lock}
          label="Connected account"
          value="Google OAuth"
          badge="Connected"
          badgeColor="emerald"
        />
      </SettingsSection>

      {/* Preferences section */}
      <SettingsSection title="Preferences">
        <SettingsRow
          icon={Bell}
          label="Notifications"
          value="Email notifications for blueprints"
          action="Configure"
        />
        <SettingsRow
          icon={Palette}
          label="Appearance"
          value="Light mode"
          action="Change"
        />
        <SettingsRow
          icon={BookOpen}
          label="Default pairing view"
          value="Science says"
          action="Change"
        />
      </SettingsSection>

      {/* Danger zone */}
      <div
        className="rounded-2xl p-5 border border-red-200/60"
        style={{
          background: 'rgba(254,242,242,0.5)',
        }}
      >
        <h3 className="text-[11px] font-bold tracking-[0.15em] uppercase text-red-400 mb-3">Danger Zone</h3>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-red-700">Delete account</p>
            <p className="text-[12px] text-red-400">Permanently remove your account and all data</p>
          </div>
          <button className="px-4 py-2 rounded-xl border border-red-300 text-red-600 text-[13px] font-medium
                             hover:bg-red-50 transition-colors">
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Shared Components
   ───────────────────────────────────────────── */

function SectionHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-2">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="text-[13px] text-[var(--fg-dim)] mt-0.5">{subtitle}</p>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, mono }: { icon: typeof Mail; label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center gap-3 py-2.5 px-3.5 rounded-xl bg-[var(--bg)]/60">
      <Icon size={15} className="text-[var(--fg-dim)] shrink-0" strokeWidth={1.8} />
      <div className="min-w-0">
        <div className="text-[11px] font-bold tracking-[0.15em] uppercase text-[var(--fg-dim)]">{label}</div>
        <div className={`text-[13px] truncate ${mono ? 'font-mono' : ''}`}>{value}</div>
      </div>
    </div>
  );
}

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={GLASS_STYLE}
    >
      <div className="px-5 pt-4 pb-2">
        <h3 className="text-[11px] font-bold tracking-[0.15em] uppercase text-[var(--fg-dim)]">{title}</h3>
      </div>
      <div className="divide-y divide-[var(--border-light)]">
        {children}
      </div>
    </div>
  );
}

function SettingsRow({
  icon: Icon,
  label,
  value,
  action,
  badge,
  badgeColor = 'gray',
}: {
  icon: typeof Mail;
  label: string;
  value: string;
  action?: string;
  badge?: string;
  badgeColor?: 'gray' | 'emerald';
}) {
  const badgeClasses = badgeColor === 'emerald'
    ? 'bg-emerald-100 text-emerald-700'
    : 'bg-[var(--bg)] text-[var(--fg-dim)]';

  return (
    <div className="flex items-center gap-4 px-5 py-3.5 group">
      <Icon size={16} className="text-[var(--fg-dim)] shrink-0" strokeWidth={1.8} />
      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-medium">{label}</div>
        <div className="text-[12px] text-[var(--fg-dim)] truncate">{value}</div>
      </div>
      {badge && (
        <span className={`text-[11px] font-bold tracking-wide uppercase px-2.5 py-1 rounded-lg ${badgeClasses}`}>
          {badge}
        </span>
      )}
      {action && (
        <button className="flex items-center gap-1 text-[12px] text-amber-600 hover:text-amber-700 font-medium opacity-0 group-hover:opacity-100 transition-opacity">
          {action}
          <ChevronRight size={12} />
        </button>
      )}
    </div>
  );
}
