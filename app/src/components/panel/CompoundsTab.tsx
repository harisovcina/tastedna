import { useRef, useMemo, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Search, X, ChevronDown, Fingerprint, Sparkles, Layers, Globe, BookOpen } from 'lucide-react';
import type { Compound, Ingredient } from '../../types/flavor';
import { getFlavorColor } from '../../utils/flavorColors';
import { useFlavorStore } from '../../store/flavorStore';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { getFoodGroup } from '../../utils/foodGroups';

gsap.registerPlugin(useGSAP);

interface Props {
  compounds: Compound[];
  accentColor: string;
  ingredient: Ingredient;
}

// ── Compound Insight types ──────────────────────────────────────

type Rarity = 'signature' | 'distinctive' | 'common' | 'universal';

interface FlavorBridge {
  ingredient: Ingredient;
  sharedNotes: string[];
  recipeCount: number;
}

interface CompoundInsight {
  rarity: Rarity;
  ingredientCount: number;
  role: string;
  bridges: FlavorBridge[];
}

const RARITY_STYLES: Record<Rarity, { bg: string; text: string; label: string; icon: typeof Fingerprint }> = {
  signature:   { bg: 'bg-violet-100',  text: 'text-violet-700',  label: 'Signature',   icon: Fingerprint },
  distinctive: { bg: 'bg-amber-100',   text: 'text-amber-700',   label: 'Distinctive', icon: Sparkles },
  common:      { bg: 'bg-sky-100',     text: 'text-sky-700',     label: 'Common',      icon: Layers },
  universal:   { bg: 'bg-gray-100',    text: 'text-gray-500',    label: 'Universal',   icon: Globe },
};

// ── Component ───────────────────────────────────────────────────

export function CompoundsTab({ compounds, ingredient }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dnaRef = useRef<HTMLDivElement>(null);
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);
  const allIngredients = useFlavorStore((s) => s.ingredients);
  const pairingLookup = useFlavorStore((s) => s.pairingLookup);

  const [hoveredFlavor, setHoveredFlavor] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { dnaSegments, flavorSummary } = useMemo(() => {
    const flavorCounts = new Map<string, number>();
    const segments: { color: string; flavor: string; width: number }[] = [];

    for (const c of compounds) {
      for (const fp of c.flavorProfile) {
        flavorCounts.set(fp, (flavorCounts.get(fp) || 0) + 1);
      }
    }

    const sorted = [...flavorCounts.entries()].sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((s, [, c]) => s + c, 0) || 1;

    for (const [flavor, count] of sorted) {
      segments.push({
        color: getFlavorColor(flavor),
        flavor,
        width: (count / total) * 100,
      });
    }

    return { dnaSegments: segments, flavorSummary: sorted };
  }, [compounds]);

  const maxCount = flavorSummary.length > 0 ? flavorSummary[0][1] : 1;

  const filteredCompounds = useMemo(() => {
    if (!search.trim()) return compounds;
    const q = search.toLowerCase();
    return compounds.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.flavorProfile.some((fp) => fp.toLowerCase().includes(q)),
    );
  }, [compounds, search]);

  // Pre-build: how many ingredients contain each compound + index
  const { compoundIngredientCount, compoundToIngredients } = useMemo(() => {
    const countMap = new Map<string, number>();
    const ingrMap = new Map<string, Ingredient[]>();
    for (const ing of allIngredients) {
      for (const cid of ing.compoundIds) {
        countMap.set(cid, (countMap.get(cid) ?? 0) + 1);
        if (!ingrMap.has(cid)) ingrMap.set(cid, []);
        ingrMap.get(cid)!.push(ing);
      }
    }
    return { compoundIngredientCount: countMap, compoundToIngredients: ingrMap };
  }, [allIngredients]);

  // Pre-build: recipe co-occurrence lookup for current ingredient
  const recipeCoocMap = useMemo(() => {
    const map = new Map<string, number>();
    const entries = pairingLookup.get(ingredient.id) ?? [];
    for (const e of entries) {
      const otherId = e.a === ingredient.id ? e.b : e.a;
      if (e.r && e.r > 0) map.set(otherId, e.r);
    }
    return map;
  }, [pairingLookup, ingredient.id]);

  const selfFoodGroup = getFoodGroup(ingredient.category).groupId;
  const selfTopProfile = new Set(ingredient.flavorProfile.slice(0, 3));
  const selfCompoundSet = useMemo(() => new Set(ingredient.compoundIds), [ingredient]);

  // Get rich compound insights (cached)
  const getCompoundInsight = useMemo(() => {
    const cache = new Map<string, CompoundInsight>();
    const compoundMap = useFlavorStore.getState().compoundMap;

    return (compoundId: string): CompoundInsight => {
      if (cache.has(compoundId)) return cache.get(compoundId)!;

      const compound = compoundMap.get(compoundId);
      const ingrCount = compoundIngredientCount.get(compoundId) ?? 0;
      const allWithCompound = compoundToIngredients.get(compoundId) ?? [];

      // Rarity
      let rarity: Rarity;
      if (ingrCount <= 5) rarity = 'signature';
      else if (ingrCount <= 19) rarity = 'distinctive';
      else if (ingrCount <= 99) rarity = 'common';
      else rarity = 'universal';

      // Role generation
      const compoundNotes = new Set((compound?.flavorProfile ?? []).map((n) => n.toLowerCase()));
      const matchedNotes = [...compoundNotes].filter((n) => selfTopProfile.has(n));
      const uniqueNotes = [...compoundNotes].filter((n) => !selfTopProfile.has(n));

      let role: string;
      if (ingrCount <= 1) {
        const noteStr = compound?.flavorProfile.slice(0, 2).join(' & ') ?? 'unique';
        role = `Exclusive to ${ingredient.name} — defines its ${noteStr} identity`;
      } else if (ingrCount <= 5) {
        const noteStr = compound?.flavorProfile.slice(0, 2).join(' & ') ?? '';
        role = `Signature molecule — one of the compounds that makes ${ingredient.name} taste like ${ingredient.name}${noteStr ? ` (${noteStr})` : ''}`;
      } else if (uniqueNotes.length > 0 && matchedNotes.length === 0) {
        role = `Adds hidden ${uniqueNotes.slice(0, 2).join(' & ')} depth beneath the dominant profile`;
      } else if (matchedNotes.length > 0) {
        role = `Key contributor to the ${matchedNotes.slice(0, 2).join(' & ')} character`;
      } else {
        role = `Background compound — part of the broader flavor foundation`;
      }

      // Bridge selection: find interesting ingredients that share this compound
      const candidates: { ing: Ingredient; score: number; sharedNotes: string[] }[] = [];

      for (const ing of allWithCompound) {
        if (ing.id === ingredient.id) continue;
        // Exclude same food group
        if (getFoodGroup(ing.category).groupId === selfFoodGroup) continue;

        // Shared flavor notes between this compound and the other ingredient's profile
        const otherProfile = new Set(ing.flavorProfile.map((n) => n.toLowerCase()));
        const sharedNotes = [...compoundNotes].filter((n) => otherProfile.has(n));

        // Score: rarity bonus × recipe co-occurrence bonus
        const rarityBonus = 1 / Math.max(Math.log2(ingrCount), 1);
        const recipeCooc = recipeCoocMap.get(ing.id) ?? 0;
        const score = rarityBonus * (recipeCooc + 0.05) + (sharedNotes.length * 0.1);

        candidates.push({ ing, score, sharedNotes });
      }

      candidates.sort((a, b) => b.score - a.score);

      // Diversify: max 1 per food group
      const bridges: FlavorBridge[] = [];
      const seenGroups = new Set<string>();
      const maxBridges = rarity === 'signature' || rarity === 'distinctive' ? 6 : 5;

      for (const c of candidates) {
        const fg = getFoodGroup(c.ing.category).groupId;
        if (seenGroups.has(fg)) continue;
        seenGroups.add(fg);

        // Get recipe count from pairing lookup
        const pairEntries = pairingLookup.get(ingredient.id) ?? [];
        const pairEntry = pairEntries.find((e) =>
          (e.a === ingredient.id && e.b === c.ing.id) ||
          (e.b === ingredient.id && e.a === c.ing.id)
        );

        bridges.push({
          ingredient: c.ing,
          sharedNotes: c.sharedNotes,
          recipeCount: pairEntry?.r ? Math.round(pairEntry.r * 10000) : 0,
        });

        if (bridges.length >= maxBridges) break;
      }

      const insight: CompoundInsight = { rarity, ingredientCount: ingrCount, role, bridges };
      cache.set(compoundId, insight);
      return insight;
    };
  }, [compoundIngredientCount, compoundToIngredients, recipeCoocMap, selfFoodGroup, selfTopProfile, selfCompoundSet, ingredient, pairingLookup]);

  useGSAP(() => {
    if (!containerRef.current) return;

    if (dnaRef.current) {
      gsap.from(dnaRef.current, {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.8,
        ease: 'power3.out',
      });
    }

    const rows = containerRef.current.querySelectorAll('[data-compound-row]');
    gsap.from(rows, {
      y: 12, opacity: 0, duration: 0.3, stagger: 0.03, ease: 'power2.out', delay: 0.2,
    });

    const bars = containerRef.current.querySelectorAll('[data-flavor-bar]');
    gsap.from(bars, {
      scaleX: 0, transformOrigin: 'left center', duration: 0.5, stagger: 0.02, ease: 'power3.out', delay: 0.3,
    });
  }, { scope: containerRef, dependencies: [compounds] });

  const isCurated = ingredient.source && ingredient.source !== 'flavordb';
  const refs = ingredient.references ?? [];

  return (
    <div ref={containerRef} className="space-y-5">
      {/* Sources / provenance disclaimer (custom ingredients only) */}
      {isCurated && (
        <div className="mx-5 mt-4 rounded-xl border border-[var(--border-light)] bg-[var(--hover-bg)] p-3.5">
          <div className="flex items-center gap-2 mb-1.5">
            <BookOpen size={12} className="text-[var(--fg-muted)]" />
            <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[var(--fg)]">
              {ingredient.source === 'curated' ? 'Curated from research' :
               ingredient.source === 'foodb'    ? 'Sourced from FooDB'     :
                                                  'Composed from components'}
            </span>
          </div>
          <p className="text-[11px] leading-[1.5] text-[var(--fg-muted)]">
            {ingredient.source === 'curated'
              ? 'Compound data was hand-curated from peer-reviewed research. Citations below.'
              : ingredient.source === 'foodb'
              ? 'Compound data sourced from the FooDB database (foodb.ca).'
              : `Compound profile estimated by combining the profiles of its component ingredients.`}
          </p>
          {refs.length > 0 && (
            <ul className="mt-2.5 space-y-1.5">
              {refs.map((r, i) => {
                const body = (
                  <>
                    <span className="font-semibold text-[var(--fg)]">{r.title}</span>
                    {r.authors && <span className="text-[var(--fg-muted)]"> — {r.authors}</span>}
                    {r.journal && <span className="text-[var(--fg-muted)] italic"> · {r.journal}</span>}
                    {r.year && <span className="text-[var(--fg-muted)]"> ({r.year})</span>}
                  </>
                );
                const href = r.url ?? (r.doi ? `https://doi.org/${r.doi}` : undefined);
                return (
                  <li key={i} className="text-[11px] leading-[1.5]">
                    {href ? (
                      <a href={href} target="_blank" rel="noreferrer" className="hover:underline">
                        {body}
                      </a>
                    ) : body}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Flavor Profile */}
      <div className="px-5">
        <div className="flex items-baseline justify-between mb-3">
          <span className="text-[11px] font-bold tracking-[0.2em] text-[var(--fg)]">
            Flavor Profile
          </span>
          <span className="text-[11px] text-[var(--fg-muted)]">
            {compounds.length} compounds
          </span>
        </div>

        <div
          ref={dnaRef}
          className="h-2.5 overflow-hidden flex border border-[var(--border)] rounded-full"
        >
          {dnaSegments.map((seg) => {
            const isActive = hoveredFlavor === seg.flavor;
            const isDimmed = hoveredFlavor !== null && !isActive;
            return (
              <div
                key={seg.flavor}
                className="h-full relative cursor-pointer"
                style={{
                  width: `${Math.max(seg.width, 0.5)}%`,
                  backgroundColor: seg.color,
                  opacity: isDimmed ? 0.25 : 1,
                  transition: 'opacity 0.15s, transform 0.15s',
                  transform: isActive ? 'scaleY(1.6)' : 'scaleY(1)',
                  transformOrigin: 'center',
                  zIndex: isActive ? 10 : 0,
                  position: 'relative',
                }}
                onMouseEnter={() => setHoveredFlavor(seg.flavor)}
                onMouseLeave={() => setHoveredFlavor(null)}
              >
                {isActive && (
                  <div
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded text-[11px] font-bold text-white whitespace-nowrap pointer-events-none z-30"
                    style={{ backgroundColor: '#374151' }}
                  >
                    {seg.flavor}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-3 space-y-1.5">
          {flavorSummary.slice(0, 8).map(([flavor, count]) => {
            const isActive = hoveredFlavor === flavor;
            const isDimmed = hoveredFlavor !== null && !isActive;
            return (
              <div
                key={flavor}
                className="flex items-center gap-2 cursor-pointer rounded-md px-1 -mx-1 transition-colors"
                style={{
                  opacity: isDimmed ? 0.35 : 1,
                  transition: 'opacity 0.15s',
                  backgroundColor: isActive ? `${getFlavorColor(flavor)}14` : 'transparent',
                }}
                onMouseEnter={() => setHoveredFlavor(flavor)}
                onMouseLeave={() => setHoveredFlavor(null)}
              >
                <span
                  className="w-2.5 h-2.5 shrink-0 border border-black/20 rounded-sm transition-transform"
                  style={{
                    backgroundColor: getFlavorColor(flavor),
                    transform: isActive ? 'scale(1.3)' : 'scale(1)',
                  }}
                />
                <span className="text-[11px] font-bold w-16 truncate text-[var(--fg)]">
                  {flavor}
                </span>
                <div className="flex-1 h-[3px] bg-[var(--border-light)] rounded-full overflow-hidden">
                  <div
                    data-flavor-bar
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${(count / maxCount) * 100}%`,
                      backgroundColor: getFlavorColor(flavor),
                      height: isActive ? '5px' : '3px',
                      marginTop: isActive ? '-1px' : '0',
                    }}
                  />
                </div>
                <span className="text-[11px] tabular-nums text-[var(--fg-muted)] w-4 text-right">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mx-5 h-px bg-[var(--border-light)]" />

      {/* Compound List */}
      <div className="px-5">
        <div className="flex items-baseline justify-between mb-2">
          <span className="text-[11px] font-bold tracking-[0.2em] text-[var(--fg)]">
            Compounds
          </span>
        </div>

        {/* Search */}
        <div className="relative mb-3">
          <label htmlFor="compound-search" className="sr-only">Search compounds or flavors</label>
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--fg-dim)]" />
          <input
            id="compound-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search compounds or flavors..."
            className="w-full pl-7 pr-7 py-1.5 text-[11px] rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none focus:border-[var(--fg-muted)] transition-colors"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors"
            >
              <X size={11} />
            </button>
          )}
        </div>

        {search && (
          <div className="text-[11px] text-[var(--fg-muted)] mb-2">
            {filteredCompounds.length} result{filteredCompounds.length !== 1 ? 's' : ''}
          </div>
        )}

        <div className="space-y-1.5">
          {filteredCompounds.map((c) => {
            const isExpanded = expandedId === c.id;
            const insight = isExpanded ? getCompoundInsight(c.id) : null;

            return (
              <div
                key={c.id}
                data-compound-row
                className={`rounded-lg border transition-colors ${
                  isExpanded
                    ? 'border-[var(--border)] bg-[var(--bg)]'
                    : 'border-[var(--border-light)] bg-[var(--bg)] hover:border-[var(--border)]'
                }`}
              >
                {/* Header — click to expand */}
                <div
                  className="flex items-center gap-2.5 p-2.5 cursor-pointer"
                  onClick={() => setExpandedId(isExpanded ? null : c.id)}
                >
                  {/* Flavor color squares with tooltips */}
                  <div className="flex gap-0.5 shrink-0">
                    {c.flavorProfile.slice(0, 4).map((fp) => (
                      <span
                        key={fp}
                        className="relative group w-3 h-3 rounded-sm border border-black/15"
                        style={{ backgroundColor: getFlavorColor(fp) }}
                      >
                        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-1.5 py-0.5 rounded bg-[var(--fg)] text-white text-[11px] font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-30">
                          {fp}
                        </span>
                      </span>
                    ))}
                    {c.flavorProfile.length > 4 && (
                      <span className="text-[11px] font-bold text-[var(--fg-dim)] self-center ml-0.5">
                        +{c.flavorProfile.length - 4}
                      </span>
                    )}
                  </div>

                  {/* Name */}
                  <span
                    className="flex-1 min-w-0 text-[11px] font-bold text-[var(--fg)] truncate"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    {c.name}
                  </span>

                  {/* Flavor pills (collapsed: top 2) */}
                  <div className="flex gap-1 shrink-0">
                    {c.flavorProfile.slice(0, 2).map((fp) => (
                      <span
                        key={fp}
                        className="px-1.5 py-px rounded text-[11px] font-medium"
                        style={{ backgroundColor: `${getFlavorColor(fp)}18`, color: getFlavorColor(fp) }}
                      >
                        {fp}
                      </span>
                    ))}
                  </div>

                  <ChevronDown
                    size={12}
                    className={`shrink-0 text-[var(--fg-dim)] transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                  />
                </div>

                {/* ── Expanded: compound insights ── */}
                {isExpanded && insight && (() => {
                  const rs = RARITY_STYLES[insight.rarity];
                  const RarityIcon = rs.icon;
                  const primaryColor = c.flavorProfile[0] ? getFlavorColor(c.flavorProfile[0]) : '#6b7280';
                  return (
                    <div className="mx-2 mb-3 rounded-xl overflow-hidden border border-[var(--border-light)]"
                      style={{ background: `linear-gradient(135deg, ${primaryColor}06 0%, transparent 60%)` }}
                    >
                      {/* Top section: rarity + role */}
                      <div className="px-3.5 pt-3.5 pb-3">
                        {/* Rarity + count row */}
                        <div className="flex items-center justify-between mb-2.5">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold tracking-wide ${rs.bg} ${rs.text}`}>
                            <RarityIcon size={11} strokeWidth={2.5} />
                            {rs.label}
                          </span>
                          <span className="text-[11px] font-medium text-[var(--fg-dim)] tabular-nums">
                            {insight.ingredientCount === 1
                              ? 'Only here'
                              : `${insight.ingredientCount} ingredient${insight.ingredientCount !== 1 ? 's' : ''}`}
                          </span>
                        </div>

                        {/* Role — the star of the card */}
                        <p className="text-[12px] leading-[1.5] text-[var(--fg)] font-medium">
                          {insight.role}
                        </p>
                      </div>

                      {/* Flavor notes strip */}
                      <div className="px-3.5 pb-3">
                        <div className="flex flex-wrap gap-1.5">
                          {c.flavorProfile.map((fp) => {
                            const col = getFlavorColor(fp);
                            return (
                              <span
                                key={fp}
                                className="inline-flex items-center gap-1 px-2 py-[3px] rounded-full text-[11px] font-semibold border"
                                style={{
                                  backgroundColor: `${col}10`,
                                  borderColor: `${col}30`,
                                  color: col,
                                }}
                              >
                                <span className="w-[5px] h-[5px] rounded-full" style={{ backgroundColor: col }} />
                                {fp}
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      {/* Divider with label */}
                      {insight.bridges.length > 0 && (
                        <div className="mx-3.5 flex items-center gap-2.5">
                          <div className="flex-1 h-px bg-[var(--border-light)]" />
                          <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[var(--fg-dim)]">
                            {insight.rarity === 'signature' ? 'Rare link' : 'Bridges to'}
                          </span>
                          <div className="flex-1 h-px bg-[var(--border-light)]" />
                        </div>
                      )}

                      {/* Flavor bridges */}
                      {insight.bridges.length > 0 ? (
                        <div className="px-2 pt-2.5 pb-2 space-y-[2px]">
                          {insight.bridges.map(({ ingredient: ing, sharedNotes, recipeCount }) => (
                            <button
                              key={ing.id}
                              onClick={(e) => { e.stopPropagation(); selectIngredient(ing.id); }}
                              className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-[var(--fg)]/[0.04] active:scale-[0.98] transition-all text-left group"
                            >
                              <div className="relative shrink-0">
                                <img
                                  src={getIngredientImageUrl(ing.name)}
                                  alt={ing.name}
                                  className="w-8 h-8 rounded-[10px] object-cover border border-[var(--border-light)] group-hover:border-[var(--border)] transition-colors"
                                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                                />
                                {/* Tiny connection dot */}
                                <span
                                  className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[var(--bg)]"
                                  style={{ backgroundColor: primaryColor }}
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <span className="text-[11px] font-bold text-[var(--fg)] truncate block leading-tight group-hover:text-[var(--fg)] transition-colors">
                                  {ing.name}
                                </span>
                                <span className="text-[11px] text-[var(--fg-dim)] leading-tight block mt-px">
                                  {sharedNotes.length > 0
                                    ? `Shared ${sharedNotes.slice(0, 2).join(' · ')} character`
                                    : ing.foodGroup}
                                </span>
                              </div>
                              {recipeCount > 0 && (
                                <span className="text-[11px] font-semibold tabular-nums shrink-0 px-2 py-[3px] rounded-full bg-[var(--hover-bg)] text-[var(--fg-muted)]">
                                  {recipeCount > 1000 ? `${(recipeCount / 1000).toFixed(1)}k` : recipeCount}
                                </span>
                              )}
                              {/* Arrow hint on hover */}
                              <svg
                                width="10" height="10" viewBox="0 0 10 10"
                                className="shrink-0 text-[var(--fg-dim)] opacity-0 group-hover:opacity-60 transition-opacity -ml-1"
                              >
                                <path d="M3 1l4 4-4 4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="px-3.5 py-4 text-center">
                          <p className="text-[11px] text-[var(--fg-dim)] italic leading-relaxed">
                            {insight.ingredientCount <= 1
                              ? `Exclusive to ${ingredient.name} — this molecule exists nowhere else in our database`
                              : 'No cross-category bridges for this compound'}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            );
          })}

          {search && filteredCompounds.length === 0 && (
            <div className="py-6 text-center text-[11px] text-[var(--fg-dim)]">
              No compounds match "{search}"
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
