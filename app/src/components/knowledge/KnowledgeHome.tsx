import { useRef, useState, useMemo, useCallback } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Search, X, Flame, GitFork, FlaskConical, Users, Sparkles, TrendingUp } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import type { Ingredient } from '../../types/flavor';
import { getIngredientImageUrl } from '../../utils/ingredientImage';

gsap.registerPlugin(useGSAP);

/* ── Types ─────────────────────────────────────────────── */

interface Props {
  onSelectIngredient: (id: string) => void;
}

interface IngredientCard {
  ingredient: Ingredient;
  stat: string;
  sortValue: number;
}

interface SectionConfig {
  key: string;
  title: string;
  subtitle: string;
  icon: typeof Flame;
  accentColor: string;
  cards: IngredientCard[];
}

/* ── Grid Card ─────────────────────────────────────────── */

function GridCard({
  card,
  onClick,
}: {
  card: IngredientCard;
  onClick: () => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const imgEl = useRef<HTMLImageElement>(null);
  const [imgError, setImgError] = useState(false);

  const color = groupColor(getFoodGroup(card.ingredient.category).groupId);
  const imageUrl = getIngredientImageUrl(card.ingredient.name);

  const enter = useCallback(() => {
    if (el.current) gsap.to(el.current, { y: -4, duration: 0.2, ease: 'power2.out' });
    if (imgEl.current) gsap.to(imgEl.current, { scale: 1.06, duration: 0.35, ease: 'power2.out' });
  }, []);

  const leave = useCallback(() => {
    if (el.current) gsap.to(el.current, { y: 0, duration: 0.2, ease: 'power2.out' });
    if (imgEl.current) gsap.to(imgEl.current, { scale: 1, duration: 0.25, ease: 'power2.out' });
  }, []);

  const recipeRank = card.ingredient.recipePopularity?.rank;

  return (
    <div
      ref={el}
      data-grid-card
      className="relative rounded-xl overflow-hidden cursor-pointer group"
      style={{ aspectRatio: '3/4' }}
      onClick={onClick}
      onMouseEnter={enter}
      onMouseLeave={leave}
    >
      {/* Image */}
      <div className="absolute inset-0 bg-[#1a1a1a]">
        {!imgError ? (
          <img
            ref={imgEl}
            src={imageUrl}
            alt={card.ingredient.name}
            className="w-full h-full object-cover will-change-transform"
            onError={() => setImgError(true)}
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-4xl font-black" style={{ color: `${color}40` }}>
              {card.ingredient.name[0]?.toUpperCase()}
            </span>
          </div>
        )}
      </div>

      {/* Gradient */}
      <div
        className="absolute inset-0"
        style={{
          background: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.2) 55%, transparent 100%)',
        }}
      />

      {/* Color accent — left edge */}
      <div className="absolute left-0 top-0 bottom-0 w-[3px]" style={{ backgroundColor: color }} />

      {/* Hover glow */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
        style={{ boxShadow: `inset 0 0 40px -8px ${color}35` }}
      />

      {/* Rank badge */}
      {recipeRank && recipeRank <= 30 && (
        <div className="absolute top-2.5 right-2.5 z-10 px-1.5 py-0.5 rounded-md text-[11px] font-bold text-white/80 bg-black/40 backdrop-blur-sm tabular-nums">
          #{recipeRank}
        </div>
      )}

      {/* Content */}
      <div className="absolute bottom-0 left-0 right-0 p-3.5 z-[3]">
        <div className="text-[13px] font-bold text-white leading-tight truncate">
          {card.ingredient.name}
        </div>
        <div className="text-[11px] text-white/40 mt-0.5 truncate uppercase tracking-wider">
          {card.ingredient.category}
        </div>
        <div
          className="text-[11px] text-white/65 mt-1.5 tabular-nums"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          {card.stat}
        </div>
      </div>
    </div>
  );
}

/* ── Section ───────────────────────────────────────────── */

function Section({
  config,
  onSelect,
  index,
}: {
  config: SectionConfig;
  onSelect: (id: string) => void;
  index: number;
}) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const Icon = config.icon;

  useGSAP(() => {
    if (!sectionRef.current) return;

    const header = sectionRef.current.querySelector('[data-section-head]');
    if (header) {
      gsap.from(header, {
        y: 24, opacity: 0, duration: 0.5, delay: index * 0.08, ease: 'power3.out',
      });
    }

    const cards = sectionRef.current.querySelectorAll('[data-grid-card]');
    gsap.from(cards, {
      scale: 0.92, opacity: 0, duration: 0.45,
      stagger: 0.05, delay: index * 0.08 + 0.1, ease: 'back.out(1.7)',
    });
  }, { scope: sectionRef });

  return (
    <div ref={sectionRef} className="mb-14">
      {/* Section header */}
      <div data-section-head className="px-10 mb-5 flex items-center gap-3">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${config.accentColor}15`, color: config.accentColor }}
        >
          <Icon size={16} strokeWidth={2} />
        </div>
        <div>
          <h2 className="text-[14px] font-bold text-[var(--fg)] tracking-tight">
            {config.title}
          </h2>
          <p className="text-[11px] text-[var(--fg-dim)] mt-0.5">
            {config.subtitle}
          </p>
        </div>
      </div>

      {/* Clean 4-column grid */}
      <div className="px-10 grid grid-cols-4 gap-3">
        {config.cards.map((card) => (
          <GridCard
            key={card.ingredient.id}
            card={card}
            onClick={() => onSelect(card.ingredient.id)}
          />
        ))}
      </div>
    </div>
  );
}

/* ── Search Results ────────────────────────────────────── */

function SearchHit({
  ingredient,
  onClick,
}: {
  ingredient: Ingredient;
  onClick: () => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [imgError, setImgError] = useState(false);
  const color = groupColor(getFoodGroup(ingredient.category).groupId);
  const imageUrl = getIngredientImageUrl(ingredient.name);

  const enter = useCallback(() => {
    if (el.current) gsap.to(el.current, { y: -2, duration: 0.15, ease: 'power2.out' });
  }, []);
  const leave = useCallback(() => {
    if (el.current) gsap.to(el.current, { y: 0, duration: 0.15, ease: 'power2.out' });
  }, []);

  const rp = ingredient.recipePopularity;

  return (
    <div
      ref={el}
      data-search-hit
      className="flex items-center gap-3 px-3.5 py-3 rounded-xl cursor-pointer bg-[var(--bg)] border border-[var(--border-light)] hover:border-[var(--border)] transition-colors"
      onClick={onClick}
      onMouseEnter={enter}
      onMouseLeave={leave}
    >
      <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 bg-[#eee] border border-[var(--border-light)]">
        {!imgError ? (
          <img src={imageUrl} alt={ingredient.name} className="w-full h-full object-cover" onError={() => setImgError(true)} />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-base font-bold" style={{ color: `${color}80` }}>
            {ingredient.name[0]?.toUpperCase()}
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-bold text-[var(--fg)] truncate">{ingredient.name}</div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
          <span className="text-[11px] text-[var(--fg-dim)] truncate uppercase tracking-wider">{ingredient.category}</span>
        </div>
      </div>
      <div className="flex flex-col items-end shrink-0 gap-0.5">
        <span className="text-[11px] text-[var(--fg-dim)] tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>
          {ingredient.compoundIds.length} cpd
        </span>
        {rp && (
          <span className="text-[11px] text-[var(--fg-dim)]">#{rp.rank} in recipes</span>
        )}
      </div>
    </div>
  );
}

/* ── Main ──────────────────────────────────────────────── */

export function KnowledgeHome({ onSelectIngredient }: Props) {
  const ingredients = useFlavorStore((s) => s.ingredients);
  const pairingLookup = useFlavorStore((s) => s.pairingLookup);
  const [searchQuery, setSearchQuery] = useState('');
  const heroRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  /* Search */
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const q = searchQuery.toLowerCase();
    return ingredients.filter((i) =>
      i.name.toLowerCase().includes(q) ||
      i.aliases.some((a) => a.toLowerCase().includes(q)) ||
      i.category.toLowerCase().includes(q)
    ).slice(0, 24);
  }, [searchQuery, ingredients]);

  /* Curated sections */
  const sections = useMemo((): SectionConfig[] => {
    const mostPopular: IngredientCard[] = ingredients
      .filter((i) => i.recipePopularity)
      .map((i) => ({
        ingredient: i,
        sortValue: i.recipePopularity!.count,
        stat: `#${i.recipePopularity!.rank} — ${(i.recipePopularity!.count / 1000).toFixed(0)}k recipes`,
      }))
      .sort((a, b) => b.sortValue - a.sortValue)
      .slice(0, 8);

    const mostConnected: IngredientCard[] = ingredients
      .map((i) => ({
        ingredient: i,
        sortValue: (pairingLookup.get(i.id) || []).length,
        stat: `${(pairingLookup.get(i.id) || []).length} pairings`,
      }))
      .sort((a, b) => b.sortValue - a.sortValue)
      .slice(0, 8);

    const crowdFavs: IngredientCard[] = ingredients
      .map((i) => {
        const p = pairingLookup.get(i.id) || [];
        const recipeBackedCount = p.filter((pr) => (pr.r ?? 0) > 0).length;
        if (recipeBackedCount === 0) return null;
        return { ingredient: i, sortValue: recipeBackedCount, stat: `${recipeBackedCount} recipe-backed pairings` };
      })
      .filter((x): x is IngredientCard => x !== null)
      .sort((a, b) => b.sortValue - a.sortValue)
      .slice(0, 8);

    const flavorBridges: IngredientCard[] = ingredients
      .map((i) => {
        const p = pairingLookup.get(i.id) || [];
        if (p.length < 5) return null;
        const self = getFoodGroup(i.category).groupId;
        let cross = 0;
        for (const pr of p) {
          const oid = pr.a === i.id ? pr.b : pr.a;
          const o = ingredients.find((x) => x.id === oid);
          if (o && getFoodGroup(o.category).groupId !== self) cross++;
        }
        const r = cross / p.length;
        return { ingredient: i, sortValue: r, stat: `${Math.round(r * 100)}% cross-group reach` };
      })
      .filter((x): x is IngredientCard => x !== null)
      .sort((a, b) => b.sortValue - a.sortValue)
      .slice(0, 8);

    const mostComplex: IngredientCard[] = ingredients
      .map((i) => ({ ingredient: i, sortValue: i.compoundIds.length, stat: `${i.compoundIds.length} flavor compounds` }))
      .sort((a, b) => b.sortValue - a.sortValue)
      .slice(0, 8);

    const hiddenGems: IngredientCard[] = ingredients
      .map((i) => {
        const p = pairingLookup.get(i.id) || [];
        if (p.length === 0) return null;
        const avg = p.reduce((sum, x) => sum + x.s, 0) / p.length;
        return { ingredient: i, sortValue: avg, stat: `${Math.round(avg * 100)}% avg compound overlap` };
      })
      .filter((x): x is IngredientCard => x !== null)
      .sort((a, b) => b.sortValue - a.sortValue)
      .slice(0, 8);

    return [
      { key: 'popular', title: 'Most Popular in Recipes', subtitle: 'The ingredients the world cooks with most', icon: Flame, accentColor: '#f59e0b', cards: mostPopular },
      { key: 'connected', title: 'Most Connected', subtitle: 'The biggest nodes in the flavor network', icon: GitFork, accentColor: '#6366f1', cards: mostConnected },
      { key: 'crowd', title: 'Crowd Favorites', subtitle: 'Most pairings validated by real recipes', icon: Users, accentColor: '#f43f5e', cards: crowdFavs },
      { key: 'bridges', title: 'Flavor Bridges', subtitle: 'Ingredients that connect across food groups', icon: Sparkles, accentColor: '#8b5cf6', cards: flavorBridges },
      { key: 'complex', title: 'Most Complex', subtitle: 'The richest molecular flavor profiles', icon: FlaskConical, accentColor: '#059669', cards: mostComplex },
      { key: 'gems', title: 'Hidden Gems', subtitle: 'High compound overlap — underexplored potential', icon: TrendingUp, accentColor: '#d97706', cards: hiddenGems },
    ];
  }, [ingredients, pairingLookup]);

  /* Hero entrance */
  useGSAP(() => {
    if (!heroRef.current) return;
    const tl = gsap.timeline();

    tl.from('[data-hero-title]', { y: 40, opacity: 0, duration: 0.6, ease: 'back.out(1.7)' }, 0);
    tl.from('[data-hero-sub]', { y: 24, opacity: 0, duration: 0.5, ease: 'power3.out' }, 0.1);
    tl.from('[data-hero-search]', { y: 16, opacity: 0, scale: 0.98, duration: 0.5, ease: 'power3.out' }, 0.18);
    tl.from('[data-hero-stats]', { y: 12, opacity: 0, duration: 0.4, ease: 'power3.out' }, 0.26);

    const countEl = heroRef.current.querySelector('[data-count]');
    if (countEl) {
      const obj = { v: 0 };
      tl.to(obj, {
        v: ingredients.length, duration: 1.2, ease: 'power2.out',
        onUpdate() { countEl.textContent = Math.round(obj.v).toLocaleString(); },
      }, 0.3);
    }

    const recipeCountEl = heroRef.current.querySelector('[data-recipe-count]');
    if (recipeCountEl) {
      const obj = { v: 0 };
      tl.to(obj, {
        v: 2.2, duration: 1.2, ease: 'power2.out',
        onUpdate() { recipeCountEl.textContent = obj.v.toFixed(1); },
      }, 0.35);
    }
  }, { scope: heroRef, dependencies: [ingredients.length] });

  /* Search results animation */
  useGSAP(() => {
    if (!resultsRef.current || !searchResults) return;
    const hits = resultsRef.current.querySelectorAll('[data-search-hit]');
    gsap.from(hits, { y: 12, opacity: 0, duration: 0.25, stagger: 0.025, ease: 'power3.out' });
  }, { scope: resultsRef, dependencies: [searchQuery] });

  return (
    <div className="pb-20">
      {/* ── Hero ──────────────────────────────────────── */}
      <div ref={heroRef} className="relative overflow-hidden">
        {/* Texture overlay */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.02]"
          style={{
            backgroundImage: 'radial-gradient(circle, #000 0.6px, transparent 0.6px)',
            backgroundSize: '14px 14px',
          }}
        />
        {/* Gradient accent */}
        <div
          className="absolute top-0 right-0 w-[400px] h-[400px] pointer-events-none opacity-[0.04]"
          style={{
            background: 'radial-gradient(circle at top right, #f59e0b, transparent 70%)',
          }}
        />

        <div className="relative px-10 pt-16 pb-12">
          <h1
            data-hero-title
            className="text-[42px] font-black text-[var(--fg)] tracking-tight leading-[1.1]"
          >
            Flavor
            <br />
            <span className="bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent">
              Intelligence.
            </span>
          </h1>

          <p
            data-hero-sub
            className="text-[14px] text-[var(--fg-muted)] mt-4 leading-relaxed max-w-md"
          >
            936 ingredients. 1,788 flavor compounds. 2.2 million recipes analyzed.
            Discover connections that science and tradition agree on.
          </p>

          {/* Search */}
          <div data-hero-search className="mt-8 max-w-lg">
            <div className="relative group">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--fg-dim)] group-focus-within:text-amber-500 transition-colors"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, category, or alias..."
                className="w-full pl-12 pr-10 py-3.5 text-[14px] bg-[var(--bg)] border border-[var(--border)] rounded-2xl text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none focus:border-amber-400 focus:shadow-[0_0_0_3px_rgba(245,158,11,0.08)] transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Stats strip */}
          <div data-hero-stats className="mt-6 flex items-center gap-6 text-[11px]">
            <div className="flex items-baseline gap-1.5">
              <span
                data-count
                className="text-[22px] font-black text-[var(--fg)] tabular-nums leading-none"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                0
              </span>
              <span className="text-[var(--fg-dim)] uppercase tracking-[0.15em] font-medium">ingredients</span>
            </div>
            <div className="w-px h-5 bg-[var(--border)]" />
            <div className="flex items-baseline gap-1.5">
              <span
                data-recipe-count
                className="text-[22px] font-black text-[var(--fg)] tabular-nums leading-none"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                0
              </span>
              <span className="text-[var(--fg-dim)] uppercase tracking-[0.15em] font-medium">M recipes</span>
            </div>
            <div className="w-px h-5 bg-[var(--border)]" />
            <div className="flex gap-1">
              {[0, 1, 2, 3, 8, 9].map((g) => (
                <div key={g} className="w-3 h-3 rounded-full" style={{ backgroundColor: groupColor(g) }} />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-10 h-px bg-[var(--border-light)] mb-10" />

      {/* ── Content ───────────────────────────────────── */}
      {searchResults ? (
        <div ref={resultsRef} className="px-10">
          <div className="flex items-center justify-between mb-5">
            <span className="text-[11px] font-bold tracking-[0.15em] text-[var(--fg-dim)] uppercase">
              {searchResults.length} result{searchResults.length !== 1 ? 's' : ''}
            </span>
            <button
              onClick={() => setSearchQuery('')}
              className="text-[11px] font-semibold text-amber-600 hover:text-amber-700 transition-colors"
            >
              Clear search
            </button>
          </div>
          {searchResults.length === 0 ? (
            <div className="text-center py-20 text-[var(--fg-dim)] text-sm">
              No ingredients match "{searchQuery}"
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {searchResults.map((i) => (
                <SearchHit key={i.id} ingredient={i} onClick={() => onSelectIngredient(i.id)} />
              ))}
            </div>
          )}
        </div>
      ) : (
        sections.map((config, i) => (
          <Section key={config.key} config={config} onSelect={onSelectIngredient} index={i} />
        ))
      )}
    </div>
  );
}
