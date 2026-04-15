import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useFlavorStore } from '../store/flavorStore';
import {
  ArrowLeft, Eye, GitFork, MessageCircle, Share2, FlaskConical,
  Send, Dna, Link2, Check, Copy, Pencil, Trash2, X,
} from 'lucide-react';
import { getIngredientImageUrl } from '../utils/ingredientImage';
import { groupColor } from '../utils/colors';
import { getFoodGroup } from '../utils/foodGroups';
import { API_BASE, GLASS_STYLE } from '../lib/constants';
import { TopNav } from '../components/ui/TopNav';
import { toast } from '../store/toastStore';

interface BlueprintData {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  ingredientIds: string[];
  isPublic: boolean;
  forkedFrom: string | null;
  forkCount: number;
  viewCount: number;
  metadata: any;
  createdAt: string;
  commentCount: number;
  user: { username: string; displayName: string | null; avatarUrl: string | null };
}

interface Comment {
  id: string;
  body: string;
  createdAt: string;
  user: { username: string; displayName: string | null; avatarUrl: string | null };
}

export function BlueprintPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const setComparisonSet = useFlavorStore((s) => s.setComparisonSet);
  const setFlavorLabOpen = useFlavorStore((s) => s.setFlavorLabOpen);

  const [blueprint, setBlueprint] = useState<BlueprintData | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editCommentText, setEditCommentText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isForking, setIsForking] = useState(false);

  // Close share dropdown on outside click
  useEffect(() => {
    if (!showShare) return;
    const handleClick = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShowShare(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showShare]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      fetch(`${API_BASE}/api/blueprints/${id}`, { credentials: 'include' }).then(r => r.ok ? r.json() : null),
      fetch(`${API_BASE}/api/blueprints/${id}/comments`).then(r => r.ok ? r.json() : []),
    ]).then(([bp, cmts]) => {
      if (!bp) { setError('Blueprint not found'); setLoading(false); return; }
      setBlueprint(bp);
      setComments(cmts);
      setLoading(false);
    }).catch(() => { setError('Failed to load'); setLoading(false); });
  }, [id]);

  const handleComment = async () => {
    if (!commentText.trim() || !id || isSubmittingComment) return;
    setIsSubmittingComment(true);
    try {
      const res = await fetch(`${API_BASE}/api/blueprints/${id}/comments`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: commentText }),
      });
      if (res.ok) {
        const comment = await res.json();
        setComments((prev) => [...prev, comment]);
        setCommentText('');
        toast.success('Comment posted');
      }
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleEditComment = async (commentId: string) => {
    if (!editCommentText.trim()) return;
    const res = await fetch(`${API_BASE}/api/comments/${commentId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: editCommentText }),
    });
    if (res.ok) {
      const updated = await res.json();
      setComments((prev) => prev.map((c) => c.id === commentId ? updated : c));
      setEditingCommentId(null);
      toast.success('Comment updated');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    toast.success('Comment deleted');
    const res = await fetch(`${API_BASE}/api/comments/${commentId}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (!res.ok) {
      toast.error('Failed to delete comment');
    }
  };

  const handleFork = async () => {
    if (!id || isForking) return;
    setIsForking(true);
    try {
      const res = await fetch(`${API_BASE}/api/blueprints/${id}/fork`, {
        method: 'POST',
        credentials: 'include',
      });
      if (res.ok) {
        const forked = await res.json();
        toast.success('Blueprint forked');
        navigate(`/b/${forked.id}`);
      }
    } finally {
      setIsForking(false);
    }
  };

  const handleOpenInLab = () => {
    if (!blueprint) return;
    setComparisonSet(blueprint.ingredientIds);
    setFlavorLabOpen(true);
    navigate('/');
  };

  const shareUrl = `${window.location.origin}/b/${id}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = () => {
    if (navigator.share) {
      navigator.share({ title: blueprint?.title, url: shareUrl });
    } else {
      handleCopy();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
        <div className="text-[var(--fg-dim)] text-sm">Loading blueprint...</div>
      </div>
    );
  }

  if (error || !blueprint) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[var(--fg-muted)] mb-4">{error || 'Not found'}</p>
          <button onClick={() => navigate('/')} className="px-4 py-2 rounded-xl bg-[var(--fg)] text-white text-sm font-medium">
            Go back
          </button>
        </div>
      </div>
    );
  }

  const ingredients = blueprint.ingredientIds
    .map((iid) => ingredientMap.get(iid))
    .filter(Boolean) as any[];
  const harmony = blueprint.metadata?.overallHarmony ?? 0;
  const conn = blueprint.metadata?.connectionSummary;
  const authorName = blueprint.user.displayName || blueprint.user.username;
  const authorInitials = authorName.split(' ').map((n: string) => n[0]).join('').toUpperCase().substring(0, 2);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <TopNav />
      <div className="max-w-[720px] mx-auto px-4 sm:px-6 pt-16 sm:pt-20 pb-6 sm:pb-8 animate-fade-in">
        {/* Back */}
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl mb-6
                     text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors text-xs font-medium group"
        >
          <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-0.5" />
          Back
        </button>

        {/* Main card */}
        <div className="rounded-2xl overflow-hidden" style={GLASS_STYLE}>
          {/* Header */}
          <div className="px-6 pt-6 pb-4">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold leading-tight">{blueprint.title}</h1>
                {blueprint.description && (
                  <p className="text-[13px] text-[var(--fg-muted)] mt-1.5 leading-relaxed">{blueprint.description}</p>
                )}
              </div>

              {/* Share */}
              <div className="relative shrink-0" ref={shareRef}>
                <button
                  onClick={() => setShowShare(!showShare)}
                  className="w-9 h-9 rounded-xl bg-[var(--bg)] border border-[var(--border-light)]
                             flex items-center justify-center text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors"
                >
                  <Share2 size={15} />
                </button>
                {showShare && (
                  <div className="absolute right-0 top-11 w-56 bg-white rounded-xl border border-[var(--border)] shadow-xl z-50 p-2">
                    <button onClick={handleCopy} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-[var(--bg)] transition-colors text-left">
                      {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} className="text-[var(--fg-dim)]" />}
                      <span className="text-[13px] font-medium">{copied ? 'Copied!' : 'Copy link'}</span>
                    </button>
                    {typeof navigator.share === 'function' && (
                      <button onClick={handleNativeShare} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-[var(--bg)] transition-colors text-left">
                        <Link2 size={14} className="text-[var(--fg-dim)]" />
                        <span className="text-[13px] font-medium">Share via...</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Author */}
            <Link
              to={`/u/${blueprint.user.username}`}
              className="inline-flex items-center gap-2.5 mb-4 group"
            >
              {blueprint.user.avatarUrl ? (
                <img src={blueprint.user.avatarUrl} alt="" referrerPolicy="no-referrer" className="w-8 h-8 rounded-full object-cover" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center text-white text-[11px] font-bold">
                  {authorInitials}
                </div>
              )}
              <div>
                <div className="text-[13px] font-semibold group-hover:text-amber-600 transition-colors">{authorName}</div>
                <div className="text-[11px] text-[var(--fg-dim)] font-mono">@{blueprint.user.username}</div>
              </div>
            </Link>

            {/* Stats row */}
            <div className="flex items-center gap-4 text-[12px] text-[var(--fg-dim)]">
              <span className="flex items-center gap-1"><Eye size={13} /> {blueprint.viewCount}</span>
              <span className="flex items-center gap-1"><GitFork size={13} /> {blueprint.forkCount}</span>
              <span className="flex items-center gap-1"><MessageCircle size={13} /> {comments.length}</span>
              {harmony > 0 && <span className="flex items-center gap-1"><Dna size={13} /> {Math.round(harmony * 100)}% harmony</span>}
            </div>
          </div>

          {/* Ingredients */}
          <div className="px-6 py-4 border-t border-[var(--border-light)]">
            <h3 className="text-[11px] font-bold tracking-[0.15em] uppercase text-[var(--fg-dim)] mb-3">
              Ingredients ({ingredients.length})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ingredients.map((ing) => {
                const color = groupColor(getFoodGroup(ing.category).groupId);
                return (
                  <div key={ing.id} className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[var(--bg)]/60">
                    <img
                      src={getIngredientImageUrl(ing.name)}
                      alt={ing.name}
                      className="w-8 h-8 rounded-lg object-cover border"
                      style={{ borderColor: color + '40' }}
                    />
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold truncate">{ing.name}</div>
                      <div className="text-[11px] text-[var(--fg-dim)]">{ing.category}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Connection stats */}
          {conn && (
            <div className="px-6 py-4 border-t border-[var(--border-light)]">
              <h3 className="text-[11px] font-bold tracking-[0.15em] uppercase text-[var(--fg-dim)] mb-3">Connections</h3>
              <div className="flex flex-wrap gap-2">
                {conn.harmony > 0 && <StatPill label="Harmony" value={conn.harmony} color="#10b981" />}
                {conn.contrast > 0 && <StatPill label="Contrast" value={conn.contrast} color="#6366f1" />}
                {conn.bridge > 0 && <StatPill label="Bridge" value={conn.bridge} color="#f59e0b" />}
                {conn.classic > 0 && <StatPill label="Classic" value={conn.classic} color="#ef4444" />}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="px-6 py-4 border-t border-[var(--border-light)] flex flex-wrap gap-2">
            <button
              onClick={handleOpenInLab}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--fg)] text-white text-[13px] font-medium hover:opacity-90 transition-opacity"
            >
              <FlaskConical size={14} />
              Open in Flavor Lab
            </button>
            {currentUser && currentUser.id !== blueprint.userId && (
              <button
                onClick={handleFork}
                disabled={isForking}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border)] text-[13px] font-medium hover:bg-[var(--bg)] transition-colors disabled:opacity-50"
              >
                <GitFork size={14} />
                {isForking ? 'Forking...' : 'Fork'}
              </button>
            )}
          </div>
        </div>

        {/* Comments */}
        <div className="mt-6 rounded-2xl overflow-hidden" style={GLASS_STYLE}>
          <div className="px-6 pt-5 pb-3">
            <h3 className="text-[11px] font-bold tracking-[0.15em] uppercase text-[var(--fg-dim)]">
              Comments ({comments.length})
            </h3>
          </div>

          {comments.length > 0 && (
            <div className="divide-y divide-[var(--border-light)]">
              {comments.map((c) => {
                const isOwn = currentUser?.username === c.user.username;
                const isEditing = editingCommentId === c.id;

                return (
                  <div key={c.id} className="px-6 py-4 group">
                    <div className="flex items-center gap-2 mb-1.5">
                      {c.user.avatarUrl ? (
                        <img src={c.user.avatarUrl} alt="" referrerPolicy="no-referrer" className="w-6 h-6 rounded-full object-cover" />
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center text-white text-[11px] font-bold">
                          {(c.user.displayName || c.user.username)[0].toUpperCase()}
                        </div>
                      )}
                      <Link to={`/u/${c.user.username}`} className="text-[13px] font-semibold hover:text-amber-600 transition-colors">
                        {c.user.displayName || c.user.username}
                      </Link>
                      <span className="text-[11px] text-[var(--fg-dim)]">
                        {new Date(c.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>

                      {/* Edit / Delete — only for own comments */}
                      {isOwn && !isEditing && (
                        <div className="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => { setEditingCommentId(c.id); setEditCommentText(c.body); }}
                            className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--fg-dim)] hover:text-amber-600 hover:bg-amber-50 transition-colors"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            onClick={() => handleDeleteComment(c.id)}
                            className="w-6 h-6 rounded-md flex items-center justify-center transition-colors
                                       text-[var(--fg-dim)] hover:text-red-500 hover:bg-red-50"
                            title="Delete comment"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="pl-8 flex items-center gap-2">
                        <input
                          type="text"
                          value={editCommentText}
                          onChange={(e) => setEditCommentText(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') handleEditComment(c.id); if (e.key === 'Escape') setEditingCommentId(null); }}
                          autoFocus
                          className="flex-1 text-[13px] bg-[var(--bg)] border border-[var(--border-light)] rounded-xl px-3.5 py-2
                                     focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
                        />
                        <button
                          onClick={() => handleEditComment(c.id)}
                          className="w-7 h-7 rounded-lg bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center text-white transition-colors"
                        >
                          <Check size={12} />
                        </button>
                        <button
                          onClick={() => setEditingCommentId(null)}
                          className="w-7 h-7 rounded-lg bg-[var(--bg)] hover:bg-[var(--border-light)] flex items-center justify-center text-[var(--fg-dim)] transition-colors"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <p className="text-[13px] text-[var(--fg-muted)] leading-relaxed pl-8">{c.body}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Comment input */}
          {currentUser ? (
            <div className="px-6 py-4 border-t border-[var(--border-light)]">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleComment(); }}
                  placeholder="Write a comment..."
                  className="flex-1 text-[13px] bg-[var(--bg)] border border-[var(--border-light)] rounded-xl px-3.5 py-2.5
                             focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
                />
                <button
                  onClick={handleComment}
                  disabled={!commentText.trim() || isSubmittingComment}
                  className="w-9 h-9 rounded-xl bg-[var(--fg)] text-white flex items-center justify-center
                             disabled:opacity-30 hover:opacity-90 transition-opacity shrink-0"
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className="px-6 py-4 border-t border-[var(--border-light)] text-center">
              <p className="text-[13px] text-[var(--fg-dim)]">
                <a href={`${API_BASE}/api/auth/google`} className="text-amber-600 font-medium hover:underline">Log in</a> to comment
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatPill({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium bg-[var(--bg)] border border-[var(--border-light)]">
      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
      {value} {label}
    </span>
  );
}
