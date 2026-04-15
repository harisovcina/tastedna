import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useFlavorStore } from '../store/flavorStore';
import {
  ArrowLeft, Users, FlaskConical, Calendar, Eye, GitFork, Dna, BellPlus, BellOff, MessageCircle,
} from 'lucide-react';
import { getIngredientImageUrl } from '../utils/ingredientImage';
import { API_BASE, GLASS_STYLE, getBannerGradient } from '../lib/constants';
import { TopNav } from '../components/ui/TopNav';
import { toast } from '../store/toastStore';

interface ProfileData {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  bannerStyle: string;
  createdAt: string;
  followerCount: number;
  followingCount: number;
  isFollowing: boolean;
  blueprints: any[];
}

export function PublicProfilePage() {
  const { username } = useParams<{ username: string }>();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // If viewing own profile, redirect to /profile (before fetching)
  useEffect(() => {
    if (currentUser && currentUser.username === username) {
      navigate('/profile', { replace: true });
    }
  }, [currentUser, username, navigate]);

  useEffect(() => {
    // Skip fetch if viewing own profile (will redirect above)
    if (!username || (currentUser && currentUser.username === username)) return;
    setLoading(true);
    fetch(`${API_BASE}/api/users/${username}/profile`, { credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) { setError('User not found'); setLoading(false); return; }
        setProfile(data);
        setLoading(false);
      })
      .catch(() => { setError('Failed to load'); setLoading(false); });
  }, [username, currentUser]);

  const handleFollow = async () => {
    if (!profile || !currentUser) return;
    if (profile.isFollowing) {
      await fetch(`${API_BASE}/api/users/${profile.id}/follow`, { method: 'DELETE', credentials: 'include' });
      setProfile({ ...profile, isFollowing: false, followerCount: profile.followerCount - 1 });
      toast.info(`Unsubscribed from @${profile.username}`);
    } else {
      await fetch(`${API_BASE}/api/users/${profile.id}/follow`, { method: 'POST', credentials: 'include' });
      setProfile({ ...profile, isFollowing: true, followerCount: profile.followerCount + 1 });
      toast.success(`Subscribed to @${profile.username}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
        <div className="text-[var(--fg-dim)] text-sm">Loading profile...</div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[var(--fg-muted)] mb-4">{error || 'Not found'}</p>
          <button onClick={() => navigate('/')} className="px-4 py-2 rounded-xl bg-[var(--fg)] text-white text-sm font-medium">Go back</button>
        </div>
      </div>
    );
  }

  const displayName = profile.displayName || profile.username;
  const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  const memberSince = new Date(profile.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const bannerGradient = getBannerGradient(profile.bannerStyle);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <TopNav />
      <div className="max-w-[720px] mx-auto px-4 sm:px-6 pt-16 sm:pt-20 pb-6 sm:pb-8 animate-fade-in">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl mb-6
                     text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors text-xs font-medium group"
        >
          <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-0.5" />
          Back
        </button>

        {/* Profile card */}
        <div className="rounded-2xl overflow-hidden" style={GLASS_STYLE}>
          {/* Banner */}
          <div className="h-24" style={{ background: bannerGradient }} />

          <div className="px-6 pb-6">
            {/* Avatar + name */}
            <div className="flex items-end gap-5 -mt-8 mb-4 relative z-10">
              {profile.avatarUrl ? (
                <img src={profile.avatarUrl} alt={displayName} referrerPolicy="no-referrer"
                     className="w-20 h-20 rounded-2xl object-cover ring-4 ring-white shadow-lg" />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center text-white text-2xl font-bold ring-4 ring-white shadow-lg">
                  {initials}
                </div>
              )}
              <div className="flex-1 min-w-0 self-end">
                <h1 className="text-xl font-bold leading-none">{displayName}</h1>
                <p className="text-[13px] text-[var(--fg-dim)] font-mono mt-1">@{profile.username}</p>
              </div>
              {/* Subscribe button */}
              {currentUser && (
                <button
                  onClick={handleFollow}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                    profile.isFollowing
                      ? 'bg-[var(--bg)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-red-500 hover:border-red-300'
                      : 'bg-[var(--fg)] text-white hover:opacity-90'
                  }`}
                >
                  {profile.isFollowing ? <><BellOff size={14} /> Unsubscribe</> : <><BellPlus size={14} /> Subscribe</>}
                </button>
              )}
            </div>

            {/* Bio */}
            {profile.bio && (
              <p className="text-[13px] text-[var(--fg-muted)] leading-relaxed mb-4">{profile.bio}</p>
            )}

            {/* Stats */}
            <div className="flex items-center gap-5 text-[13px]">
              <span className="flex items-center gap-1.5">
                <Users size={14} className="text-[var(--fg-dim)]" />
                <strong>{profile.followerCount}</strong> <span className="text-[var(--fg-dim)]">subscribers</span>
              </span>
              <span className="flex items-center gap-1.5">
                <strong>{profile.followingCount}</strong> <span className="text-[var(--fg-dim)]">subscriptions</span>
              </span>
              <span className="flex items-center gap-1.5 text-[var(--fg-dim)]">
                <Calendar size={14} /> {memberSince}
              </span>
            </div>
          </div>
        </div>

        {/* Blueprints */}
        <div className="mt-6">
          <h2 className="text-[11px] font-bold tracking-[0.15em] uppercase text-[var(--fg-dim)] mb-3 px-1">
            Blueprints ({profile.blueprints.length})
          </h2>

          {profile.blueprints.length === 0 ? (
            <div className="rounded-2xl p-8 text-center" style={GLASS_STYLE}>
              <FlaskConical size={24} className="text-[var(--fg-dim)] mx-auto mb-2" />
              <p className="text-[13px] text-[var(--fg-dim)]">No public blueprints yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {profile.blueprints.map((bp: any) => {
                const names = bp.ingredientIds
                  .map((iid: string) => ingredientMap.get(iid)?.name)
                  .filter(Boolean) as string[];
                const harmony = bp.metadata?.overallHarmony ?? 0;

                return (
                  <Link
                    key={bp.id}
                    to={`/b/${bp.id}`}
                    className="block rounded-2xl p-5 hover:scale-[1.01] active:scale-[0.99] transition-transform"
                    style={GLASS_STYLE}
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <h3 className="text-[15px] font-bold truncate">{bp.title}</h3>
                      <div className="flex items-center gap-3 text-[12px] text-[var(--fg-dim)] shrink-0">
                        <span className="flex items-center gap-1"><Eye size={12} /> {bp.viewCount}</span>
                        <span className="flex items-center gap-1"><GitFork size={12} /> {bp.forkCount}</span>
                        {(bp.commentCount ?? 0) > 0 && (
                          <span className="flex items-center gap-1"><MessageCircle size={12} /> {bp.commentCount}</span>
                        )}
                      </div>
                    </div>

                    {/* Ingredient images */}
                    <div className="flex -space-x-2 mb-3">
                      {names.slice(0, 6).map((name) => (
                        <img
                          key={name}
                          src={getIngredientImageUrl(name)}
                          alt={name}
                          className="w-8 h-8 rounded-full object-cover border-2 border-white"
                        />
                      ))}
                      {names.length > 6 && (
                        <div className="w-8 h-8 rounded-full bg-[var(--bg)] border-2 border-white flex items-center justify-center text-[11px] font-bold text-[var(--fg-dim)]">
                          +{names.length - 6}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-[12px] text-[var(--fg-dim)]">
                      {harmony > 0 && <span className="flex items-center gap-1"><Dna size={12} /> {Math.round(harmony * 100)}%</span>}
                      <span>{names.length} ingredients</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
