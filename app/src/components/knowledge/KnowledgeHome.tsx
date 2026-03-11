import { useRef, useState, useMemo, useCallback } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Search } from 'lucide-react';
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

interface RowConfig {
  key: string;
  title: string;
  cards: IngredientCard[];
}

/* ── Specimen Card ─────────────────────────────────────── */
/*
 * Full-bleed image with dark gradient overlay.
 * Name + stat rendered in white over the image.
 * Food-group color glows on hover + card lifts.
 */

function SpecimenCard({
  card,
  onClick,
}: {
  card: IngredientCard;
  onClick: () => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const imgEl = useRef<HTMLImageElement>(null);
  const glowEl = useRef<HTMLDivElement>(null);
  const [imgError, setImgError] = useState(false);

  const color = groupColor(getFoodGroup(card.ingredient.category).groupId);
  const imageUrl = getIngredientImageUrl(card.ingredient.name);

  const enter = useCallback(() => {
    if (!el.current) return;
    gsap.to(el.current, {
      y: -6,
      duration: 0.25,
      ease: 'power2.out',
    });
    if (imgEl.current) {
      gsap.to(imgEl.current, { scale: 1.06, duration: 0.4, ease: 'power2.out' });
    }
    if (glowEl.current) {
      gsap.to(glowEl.current, { opacity: 1, duration: 0.25, ease: 'power2.out' });
    }
  }, []);

  const leave = useCallback(() => {
    if (!el.current) return;
    gsap.to(el.current, {
      y: 0,
      duration: 0.25,
      ease: 'power2.out',
    });
    if (imgEl.current) {
      gsap.to(imgEl.current, { scale: 1, duration: 0.3, ease: 'power2.out' });
    }
    if (glowEl.current) {
      gsap.to(glowEl.current, { opacity: 0, duration: 0.25, ease: 'power2.out' });
    }
  }, []);

  return (
    <div
      ref={el}
      className="w-[190px] h-[220px] shrink-0 rounded-2xl overflow-hidden cursor-pointer relative group"
      onClick={onClick}
      onMouseEnter={enter}
      onMouseLeave={leave}
    >
      {/* Glow ring — hidden by default, fades in on hover */}
      <div
        ref={glowEl}
        className="absolute -inset-[2px] rounded-2xl opacity-0 pointer-events-none z-0"
        style={{
          boxShadow: `0 0 20px 2px ${color}50, inset 0 0 0 2px ${color}60`,
        }}
      />

      {/* Image fill */}
      <div className="absolute inset-0 bg-[#1a1a1a] z-[1]">
        {!imgError ? (
          <img
            ref={imgEl}
            src={imageUrl}
            alt={card.ingredient.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-5xl font-bold" style={{ color: color + '50' }}>
              {card.ingredient.name[0]?.toUpperCase()}
            </span>
          </div>
        )}
      </div>

      {/* Gradient overlay */}
      <div
        className="absolute inset-0 z-[2]"
        style={{
          background: `linear-gradient(to top, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.35) 45%, rgba(0,0,0,0.05) 100%)`,
        }}
      />

      {/* Food group accent — thin left edge */}
      <div
        className="absolute left-0 top-0 bottom-0 w-[3px] z-[3]"
        style={{ backgroundColor: color }}
      />

      {/* Text content */}
      <div className="absolute bottom-0 left-0 right-0 p-4 z-[3]">
        <div className="text-[13px] font-bold text-white leading-tight truncate">
          {card.ingredient.name}
        </div>
        <div className="text-[10px] text-white/50 mt-0.5 truncate uppercase tracking-wider">
          {card.ingredient.category}
        </div>
        <div
          className="text-[11px] text-white/80 mt-2 tabular-nums"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          {card.stat}
        </div>
      </div>
    </div>
  );
}

/* ── Row ───────────────────────────────────────────────── */

function SpecimenRow({
  config,
  onSelect,
  index,
}: {
  config: RowConfig;
  onSelect: (id: string) => void;
  index: number;
}) {
  const rowRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!rowRef.current) return;

    // Header
    const header = rowRef.current.querySelector('[data-row-title]');
    if (header) {
      gsap.from(header, {
        y: 20,
        opacity: 0,
        duration: 0.5,
        delay: index * 0.1,
        ease: 'power3.out',
      });
    }

    // Cards — stagger scale + fade
    const cards = rowRef.current.querySelectorAll('[data-card]');
    gsap.from(cards, {
      scale: 0.88,
      opacity: 0,
      duration: 0.5,
      stagger: 0.06,
      delay: index * 0.1 + 0.12,
      ease: 'back.out(1.7)',
    });
  }, { scope: rowRef });

  return (
    <div ref={rowRef} className="mb-10">
      {/* Section title — clean, no icon box */}
      <div data-row-title className="px-10 mb-4">
        <h2 className="text-[13px] font-bold text-[var(--fg)] tracking-tight uppercase">
          {config.title}
        </h2>
      </div>

      {/* Scrollable card strip */}
      <div className="relative">
        <div className="flex gap-4 overflow-x-auto px-10 py-3 hide-scrollbar">
          {config.cards.map((card) => (
            <div key={card.ingredient.id} data-card>
              <SpecimenCard
                card={card}
                onClick={() => onSelect(card.ingredient.id)}
              />
            </div>
          ))}
        </div>

        {/* Edge fade masks */}
        <div
          className="absolute left-0 top-0 bottom-0 w-12 pointer-events-none z-10"
          style={{ background: 'linear-gradient(to right, var(--bg-panel), transparent)' }}
        />
        <div
          className="absolute right-0 top-0 bottom-0 w-12 pointer-events-none z-10"
          style={{ background: 'linear-gradient(to left, var(--bg-panel), transparent)' }}
        />
      </div>
    </div>
  );
}

/* ── Search Result Row ─────────────────────────────────── */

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
    if (!el.current) return;
    gsap.to(el.current, {
      y: -3,
      boxShadow: `0 8px 24px -4px ${color}22, 0 2px 8px rgba(0,0,0,0.06)`,
      duration: 0.2,
      ease: 'power2.out',
    });
  }, [color]);

  const leave = useCallback(() => {
    if (!el.current) return;
    gsap.to(el.current, {
      y: 0,
      boxShadow: '0 0 0 0 transparent',
      duration: 0.2,
      ease: 'power2.out',
    });
  }, []);

  return (
    <div
      ref={el}
      data-search-hit
      className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer bg-white/60 border border-[var(--border-light)] hover:border-[var(--border)] transition-colors"
      onClick={onClick}
      onMouseEnter={enter}
      onMouseLeave={leave}
    >
      <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-[#eee]">
        {!imgError ? (
          <img
            src={imageUrl}
            alt={ingredient.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-base font-bold"
            style={{ color: color + '80' }}
          >
            {ingredient.name[0]?.toUpperCase()}
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-semibold text-[var(--fg)] truncate">
          {ingredient.name}
        </div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
          <span className="text-[10px] text-[var(--fg-dim)] truncate uppercase tracking-wider">
            {ingredient.category}
          </span>
        </div>
      </div>
      <div
        className="text-[10px] text-[var(--fg-dim)] tabular-nums shrink-0"
        style={{ fontFamily: "'DM Mono', monospace" }}
      >
        {ingredient.compoundIds.length}c
      </div>
    </div>
  );
}

/* ── Main ──────────────────────────────────────────────── */

export function KnowledgeHome({ onSelectIngredient }: Props) {
  const ingredients = useFlavorStore((s) => s.ingredients);
  const pairingIndex = useFlavorStore((s) => s.pairingIndex);
  const [searchQuery, setSearchQuery] = useState('');
  const heroRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  /* Search */
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const q = searchQuery.toLowerCase();
    return ingredients.filter((i) => i.name.toLowerCase().includes(q)).slice(0, 20);
  }, [searchQuery, ingredients]);

  /* Curated rows */
  const rows = useMemo((): RowConfig[] => {
    const mostConnected: IngredientCard[] = ingredients
      .map((i) => ({
        ingredient: i,
        sortValue: (pairingIndex.get(i.id) || []).length,
        stat: `${(pairingIndex.get(i.id) || []).length} pairings`,
      }))
      .sort((a, b) => b.sortValue - a.sortValue)
      .slice(0, 12);

    const flavorBridges: IngredientCard[] = ingredients
      .map((i) => {
        const p = pairingIndex.get(i.id) || [];
        if (p.length < 5) return null;
        const self = getFoodGroup(i.category).groupId;
        let cross = 0;
        for (const pr of p) {
          const oid = pr.ingredientA === i.id ? pr.ingredientB : pr.ingredientA;
          const o = ingredients.find((x) => x.id === oid);
          if (o && getFoodGroup(o.category).groupId !== self) cross++;
        }
        const r = cross / p.length;
        return { ingredient: i, sortValue: r, stat: `${Math.round(r * 100)}% cross-group` };
      })
      .filter((x): x is IngredientCard => x !== null)
      .sort((a, b) => b.sortValue - a.sortValue)
      .slice(0, 12);

    const mostComplex: IngredientCard[] = ingredients
      .map((i) => ({ ingredient: i, sortValue: i.compoundIds.length, stat: `${i.compoundIds.length} compounds` }))
      .sort((a, b) => b.sortValue - a.sortValue)
      .slice(0, 12);

    const worldTravelers: IngredientCard[] = ingredients
      .filter((i) => i.cuisines.length > 0)
      .map((i) => ({ ingredient: i, sortValue: i.cuisines.length, stat: `${i.cuisines.length} cuisines` }))
      .sort((a, b) => b.sortValue - a.sortValue)
      .slice(0, 12);

    const hiddenGems: IngredientCard[] = ingredients
      .map((i) => {
        const p = pairingIndex.get(i.id) || [];
        if (p.length === 0) return null;
        const avg = p.reduce((s, x) => s + x.overlapScore, 0) / p.length;
        return { ingredient: i, sortValue: avg, stat: `${Math.round(avg * 100)}% avg overlap` };
      })
      .filter((x): x is IngredientCard => x !== null)
      .sort((a, b) => b.sortValue - a.sortValue)
      .slice(0, 12);

    return [
      { key: 'connected', title: 'Most Connected', cards: mostConnected },
      { key: 'bridges', title: 'Flavor Bridges', cards: flavorBridges },
      { key: 'complex', title: 'Most Complex', cards: mostComplex },
      { key: 'travelers', title: 'World Travelers', cards: worldTravelers },
      { key: 'gems', title: 'Hidden Gems', cards: hiddenGems },
    ];
  }, [ingredients, pairingIndex]);

  /* Hero entrance */
  useGSAP(() => {
    if (!heroRef.current) return;
    const tl = gsap.timeline();

    tl.from('[data-hero-title]', { y: 30, opacity: 0, duration: 0.6, ease: 'back.out(1.7)' }, 0);
    tl.from('[data-hero-sub]', { y: 20, opacity: 0, duration: 0.5, ease: 'power3.out' }, 0.08);
    tl.from('[data-hero-search]', { y: 16, opacity: 0, scale: 0.98, duration: 0.5, ease: 'power3.out' }, 0.16);
    tl.from('[data-hero-stats]', { y: 12, opacity: 0, duration: 0.4, ease: 'power3.out' }, 0.24);

    // Count-up
    const countEl = heroRef.current.querySelector('[data-count]');
    if (countEl) {
      const obj = { v: 0 };
      tl.to(obj, {
        v: ingredients.length,
        duration: 1.2,
        ease: 'power2.out',
        onUpdate() { countEl.textContent = Math.round(obj.v).toLocaleString(); },
      }, 0.3);
    }
  }, { scope: heroRef, dependencies: [ingredients.length] });

  /* Search results animation */
  useGSAP(() => {
    if (!resultsRef.current || !searchResults) return;
    const hits = resultsRef.current.querySelectorAll('[data-search-hit]');
    gsap.from(hits, { y: 12, opacity: 0, duration: 0.3, stagger: 0.03, ease: 'power3.out' });
  }, { scope: resultsRef, dependencies: [searchQuery] });

  return (
    <div className="pb-20">
      {/* ── Hero ──────────────────────────────────────── */}
      <div ref={heroRef} className="relative overflow-hidden">
        {/* Subtle texture */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.025]"
          style={{
            backgroundImage: 'radial-gradient(circle, #000 0.8px, transparent 0.8px)',
            backgroundSize: '16px 16px',
          }}
        />

        <div className="relative px-10 pt-14 pb-10 max-w-2xl">
          <h1
            data-hero-title
            className="text-4xl font-bold text-[var(--fg)] tracking-tight leading-[1.15]"
          >
            Explore every
            <br />
            <span className="text-[var(--fg-dim)]">ingredient.</span>
          </h1>

          <p
            data-hero-sub
            className="text-[13px] text-[var(--fg-muted)] mt-3 leading-relaxed max-w-sm"
          >
            Compounds, pairings, cuisines, and flavor profiles — all in one place.
          </p>

          {/* Search */}
          <div data-hero-search className="mt-7 max-w-md">
            <div className="relative group">
              <Search
                size={17}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--fg-dim)] group-focus-within:text-[var(--fg)] transition-colors"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ingredients..."
                className="w-full pl-11 pr-4 py-3 text-sm bg-white/80 backdrop-blur-sm border border-[var(--border)] rounded-xl text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none focus:border-[var(--fg-muted)] focus:shadow-[0_0_0_3px_rgba(0,0,0,0.03)] transition-all"
              />
            </div>
          </div>

          {/* Stats row */}
          <div data-hero-stats className="mt-5 flex items-center gap-5 text-[11px]">
            <div className="flex items-baseline gap-1">
              <span
                data-count
                className="text-lg font-bold text-[var(--fg)] tabular-nums"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                0
              </span>
              <span className="text-[var(--fg-dim)] uppercase tracking-widest">ingredients</span>
            </div>
            <div className="w-px h-3.5 bg-[var(--border)]" />
            <div className="flex gap-1.5">
              {[0, 1, 2, 3, 8, 9].map((g) => (
                <div
                  key={g}
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: groupColor(g) }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-10 h-px bg-[var(--border-light)] mb-8" />

      {/* ── Content ───────────────────────────────────── */}
      {searchResults ? (
        <div ref={resultsRef} className="px-10">
          <div className="text-[11px] font-bold tracking-[0.15em] text-[var(--fg-dim)] uppercase mb-4">
            {searchResults.length} result{searchResults.length !== 1 ? 's' : ''}
          </div>
          {searchResults.length === 0 ? (
            <div className="text-center py-20 text-[var(--fg-dim)] text-sm">
              No ingredients match "{searchQuery}"
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {searchResults.map((i) => (
                <SearchHit
                  key={i.id}
                  ingredient={i}
                  onClick={() => onSelectIngredient(i.id)}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        rows.map((config, i) => (
          <SpecimenRow key={config.key} config={config} onSelect={onSelectIngredient} index={i} />
        ))
      )}
    </div>
  );
}
