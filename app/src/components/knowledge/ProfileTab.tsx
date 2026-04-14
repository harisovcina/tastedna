import { useRef, useMemo, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  Leaf,
  Sun,
  Snowflake,
  Flower2,
  CloudRain,
  Hash,
  Dna,
  FlaskConical,
  Check,
} from 'lucide-react';
import type { Ingredient, Compound } from '../../types/flavor';
import { useFlavorStore } from '../../store/flavorStore';
import { getFlavorColor } from '../../utils/flavorColors';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';

gsap.registerPlugin(useGSAP);

// ── Types ──────────────────────────────────────────────────────────────────────

interface Props {
  ingredient: Ingredient;
  imageUrl: string;
  compounds: Compound[];
}

/** Rarity tier for a compound based on how many ingredients share it. */
interface RarityTier {
  label: string;
  min: number;
  max: number;
  color: string;
}

const RARITY_TIERS: RarityTier[] = [
  { label: 'Signature', min: 1, max: 5, color: '#c084fc' },
  { label: 'Distinctive', min: 6, max: 19, color: '#60a5fa' },
  { label: 'Common', min: 20, max: 99, color: '#34d399' },
  { label: 'Universal', min: 100, max: Infinity, color: '#94a3b8' },
];

// ── Dietary badge config ───────────────────────────────────────────────────────

interface DietaryBadge {
  key: keyof Ingredient['dietary'];
  label: string;
  icon: React.ElementType;
}

const DIETARY_BADGES: DietaryBadge[] = [
  { key: 'vegan', label: 'Vegan', icon: Leaf },
  { key: 'vegetarian', label: 'Vegetarian', icon: Leaf },
  { key: 'glutenFree', label: 'Gluten-Free', icon: Check },
  { key: 'dairyFree', label: 'Dairy-Free', icon: Check },
  { key: 'nutFree', label: 'Nut-Free', icon: Check },
  { key: 'eggFree', label: 'Egg-Free', icon: Check },
  { key: 'alcoholFree', label: 'Alcohol-Free', icon: Check },
  { key: 'halal', label: 'Halal', icon: Check },
  { key: 'kosher', label: 'Kosher', icon: Check },
];

// ── Season config ──────────────────────────────────────────────────────────────

const SEASON_ICONS: Record<string, React.ElementType> = {
  spring: Flower2,
  summer: Sun,
  fall: CloudRain,
  winter: Snowflake,
};

// ── Component ──────────────────────────────────────────────────────────────────

export function ProfileTab({ ingredient, imageUrl, compounds }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dnaBarRef = useRef<HTMLDivElement>(null);
  const rarityBarRef = useRef<HTMLDivElement>(null);

  const [imgError, setImgError] = useState(false);

  const allIngredients = useFlavorStore((s) => s.ingredients);

  const foodGroup = getFoodGroup(ingredient.category);
  const fgColor = groupColor(foodGroup.groupId);

  // ── Heavy computations ─────────────────────────────────────────────────────

  /** Map<compoundId, number of ingredients that contain it> */
  const compoundIngredientCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const ing of allIngredients) {
      for (const cid of ing.compoundIds) {
        map.set(cid, (map.get(cid) || 0) + 1);
      }
    }
    return map;
  }, [allIngredients]);

  /** DNA bar segments — flavor distribution */
  const dnaSegments = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of compounds) {
      for (const fp of c.flavorProfile) {
        counts.set(fp, (counts.get(fp) || 0) + 1);
      }
    }
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((s, [, c]) => s + c, 0) || 1;
    return sorted.map(([flavor, count]) => ({
      flavor,
      count,
      color: getFlavorColor(flavor),
      width: (count / total) * 100,
    }));
  }, [compounds]);

  /** Top 5 flavor categories */
  const topFlavors = useMemo(() => dnaSegments.slice(0, 5), [dnaSegments]);

  /** Rarity breakdown for this ingredient's compounds */
  const rarityBreakdown = useMemo(() => {
    const counts = RARITY_TIERS.map((tier) => ({ ...tier, count: 0 }));
    for (const c of compounds) {
      const shared = compoundIngredientCount.get(c.id) ?? 1;
      for (const tier of counts) {
        if (shared >= tier.min && shared <= tier.max) {
          tier.count++;
          break;
        }
      }
    }
    const total = compounds.length || 1;
    return counts.map((t) => ({ ...t, pct: (t.count / total) * 100 }));
  }, [compounds, compoundIngredientCount]);

  /** 6 rarest (most signature) compounds */
  const signatureCompounds = useMemo(() => {
    const withRarity = compounds.map((c) => ({
      compound: c,
      sharedCount: compoundIngredientCount.get(c.id) ?? 1,
    }));
    withRarity.sort((a, b) => a.sharedCount - b.sharedCount);
    return withRarity.slice(0, 6);
  }, [compounds, compoundIngredientCount]);

  /** Active dietary flags */
  const activeDietary = useMemo(
    () => DIETARY_BADGES.filter((badge) => ingredient.dietary[badge.key]),
    [ingredient.dietary],
  );

  // ── GSAP animations ────────────────────────────────────────────────────────

  useGSAP(
    () => {
      if (!containerRef.current) return;

      // Hero image
      const heroImg = containerRef.current.querySelector('[data-profile-hero-img]');
      if (heroImg) {
        gsap.from(heroImg, {
          scale: 0.8,
          duration: 0.5,
          ease: 'back.out(1.7)',
        });
      }

      // Text elements stagger
      const textEls = containerRef.current.querySelectorAll('[data-profile-text]');
      if (textEls.length) {
        gsap.from(textEls, {
          y: 20,
          opacity: 0,
          duration: 0.5,
          stagger: 0.06,
          ease: 'power3.out',
          delay: 0.15,
        });
      }

      // DNA bar
      if (dnaBarRef.current) {
        gsap.from(dnaBarRef.current, {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: 0.8,
          ease: 'power3.out',
          delay: 0.3,
        });
      }

      // Rarity bar segments
      if (rarityBarRef.current) {
        const segments = rarityBarRef.current.querySelectorAll('[data-rarity-seg]');
        gsap.from(segments, {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: 0.6,
          stagger: 0.08,
          ease: 'power3.out',
          delay: 0.5,
        });
      }

      // Compound cards
      const cards = containerRef.current.querySelectorAll('[data-profile-compound]');
      if (cards.length) {
        gsap.from(cards, {
          scale: 0.9,
          opacity: 0,
          duration: 0.45,
          stagger: 0.05,
          ease: 'power3.out',
          delay: 0.6,
        });
      }
    },
    { scope: containerRef, dependencies: [ingredient.id] },
  );

  // ── Helpers ────────────────────────────────────────────────────────────────

  /** Rarity role description */
  function getRarityRole(sharedCount: number): string {
    if (sharedCount === 1) return 'Exclusive — found nowhere else';
    if (sharedCount <= 5) return 'Signature — defines the unique character';
    return 'Distinctive — shared with few';
  }

  /** Rarity tier color */
  function getRarityColor(sharedCount: number): string {
    for (const tier of RARITY_TIERS) {
      if (sharedCount >= tier.min && sharedCount <= tier.max) return tier.color;
    }
    return '#94a3b8';
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div ref={containerRef} className="space-y-8 px-8 py-8">
      {/* ━━ 1. Hero ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section data-profile-hero>
        <div className="flex items-start gap-6">
          {/* Image */}
          <div
            data-profile-hero-img
            className="w-[100px] h-[100px] shrink-0 overflow-hidden rounded-2xl border-2"
            style={{ borderColor: fgColor, boxShadow: `0 0 28px ${fgColor}33` }}
          >
            {!imgError ? (
              <img
                src={imageUrl}
                alt={ingredient.name}
                className="w-full h-full object-cover"
                onError={() => setImgError(true)}
              />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center text-3xl font-bold"
                style={{ backgroundColor: '#f3f4f6', color: '#1a1a1a' }}
              >
                {ingredient.name[0]?.toUpperCase()}
              </div>
            )}
          </div>

          {/* Identity */}
          <div className="flex-1 min-w-0">
            <h2 data-profile-text className="text-3xl font-bold text-[var(--fg)] leading-tight">
              {ingredient.name}
            </h2>
            {ingredient.scientificName && (
              <p data-profile-text className="text-sm italic text-[var(--fg-muted)] mt-0.5">
                {ingredient.scientificName}
              </p>
            )}

            {/* Category pill */}
            <div data-profile-text className="flex items-center gap-2 mt-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full border border-[var(--border-light)]">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: fgColor }}
                />
                {ingredient.category}
              </span>
            </div>
          </div>
        </div>

        {/* Dietary badges */}
        {activeDietary.length > 0 && (
          <div data-profile-text className="flex flex-wrap gap-1.5 mt-4">
            {activeDietary.map((badge) => {
              const Icon = badge.icon;
              return (
                <span
                  key={badge.key}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-full bg-[var(--bg)] border border-[var(--border-light)] text-[var(--fg-muted)]"
                >
                  <Icon size={12} />
                  {badge.label}
                </span>
              );
            })}
          </div>
        )}

        {/* Season pills */}
        {ingredient.season && ingredient.season.length > 0 && (
          <div data-profile-text className="flex items-center gap-1.5 mt-3">
            <span className="text-[11px] font-bold tracking-[0.15em] text-[var(--fg-dim)] uppercase mr-1">
              Season
            </span>
            {ingredient.season.map((s) => {
              const Icon = SEASON_ICONS[s.toLowerCase()] ?? Sun;
              return (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-full bg-[var(--bg)] border border-[var(--border-light)] text-[var(--fg-muted)]"
                >
                  <Icon size={12} />
                  {s}
                </span>
              );
            })}
          </div>
        )}

        {/* Recipe popularity */}
        {ingredient.recipePopularity && (
          <div data-profile-text className="mt-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <Hash size={13} className="text-[var(--fg-dim)]" />
                <span
                  className="text-sm font-bold text-[var(--fg)] tabular-nums"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  Ranked #{ingredient.recipePopularity.rank}
                </span>
              </div>
              <span className="text-xs text-[var(--fg-muted)]">
                in {ingredient.recipePopularity.count.toLocaleString()} recipes
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full bg-[var(--border-light)] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(ingredient.recipePopularity.score * 100, 1)}%`,
                  backgroundColor: fgColor,
                }}
              />
            </div>
          </div>
        )}

        {/* Description */}
        {ingredient.description && (
          <p data-profile-text className="mt-5 text-sm leading-relaxed text-[var(--fg-muted)]">
            {ingredient.description}
          </p>
        )}
      </section>

      {/* ━━ 2. Flavor DNA ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section data-profile-dna>
        <div data-profile-text className="flex items-baseline gap-2 mb-4">
          <Dna size={16} className="text-[var(--fg-dim)]" />
          <h3 className="text-lg font-bold text-[var(--fg)]">Flavor DNA</h3>
          <span className="text-xs text-[var(--fg-dim)] tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>
            {compounds.length} compounds
          </span>
        </div>

        {/* Segmented genome bar */}
        <div
          ref={dnaBarRef}
          className="h-3 flex overflow-hidden rounded-full border border-[var(--border)]"
        >
          {dnaSegments.map((seg) => (
            <div
              key={seg.flavor}
              className="h-full relative group"
              style={{
                width: `${Math.max(seg.width, 0.5)}%`,
                backgroundColor: seg.color,
              }}
            >
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded text-[11px] font-bold text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-30" style={{ backgroundColor: '#374151' }}>
                {seg.flavor} ({seg.count})
              </div>
            </div>
          ))}
        </div>

        {/* Top 5 flavor pills */}
        <div data-profile-text className="flex flex-wrap gap-2 mt-4">
          {topFlavors.map((seg) => (
            <span
              key={seg.flavor}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--border-light)]"
              style={{ color: seg.color }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              {seg.flavor}
              <span
                className="text-[var(--fg-dim)] tabular-nums"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {seg.count}
              </span>
            </span>
          ))}
        </div>

        {/* Compound rarity breakdown */}
        <div data-profile-text className="mt-6">
          <div className="text-[11px] font-bold tracking-[0.15em] text-[var(--fg)] uppercase mb-2">
            Compound Rarity
          </div>

          {/* Stacked bar */}
          <div
            ref={rarityBarRef}
            className="h-2.5 flex overflow-hidden rounded-full border border-[var(--border)]"
          >
            {rarityBreakdown
              .filter((t) => t.count > 0)
              .map((tier) => (
                <div
                  key={tier.label}
                  data-rarity-seg
                  className="h-full"
                  style={{
                    width: `${Math.max(tier.pct, 0.5)}%`,
                    backgroundColor: tier.color,
                  }}
                />
              ))}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
            {rarityBreakdown.map((tier) => (
              <span key={tier.label} className="inline-flex items-center gap-1.5 text-[11px] text-[var(--fg-muted)]">
                <span
                  className="w-2 h-2 rounded-sm"
                  style={{ backgroundColor: tier.color }}
                />
                {tier.label}
                <span className="tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>
                  {tier.count}
                </span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ━━ 3. Signature Compounds ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section data-profile-signature>
        <div data-profile-text className="flex items-baseline gap-2 mb-4">
          <FlaskConical size={16} className="text-[var(--fg-dim)]" />
          <h3 className="text-lg font-bold text-[var(--fg)]">Signature Molecules</h3>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {signatureCompounds.map(({ compound, sharedCount }) => (
            <div
              key={compound.id}
              data-profile-compound
              className="bg-[var(--bg)] border border-[var(--border-light)] rounded-xl p-3.5 hover:border-[var(--border)] transition-colors"
            >
              {/* Compound name */}
              <div
                className="text-[12px] font-bold text-[var(--fg)] truncate mb-2"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {compound.name}
              </div>

              {/* Flavor pills */}
              <div className="flex flex-wrap gap-1 mb-2.5">
                {compound.flavorProfile.slice(0, 4).map((fp) => (
                  <span
                    key={fp}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] rounded bg-[var(--bg-panel)] border border-[var(--border-light)]"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: getFlavorColor(fp) }}
                    />
                    {fp}
                  </span>
                ))}
                {compound.flavorProfile.length > 4 && (
                  <span className="text-[11px] text-[var(--fg-dim)] self-center">
                    +{compound.flavorProfile.length - 4}
                  </span>
                )}
              </div>

              {/* Rarity count */}
              <div className="flex items-center gap-1.5 mb-1">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: getRarityColor(sharedCount) }}
                />
                <span
                  className="text-[11px] text-[var(--fg-muted)] tabular-nums"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  in {sharedCount} ingredient{sharedCount !== 1 ? 's' : ''}
                </span>
              </div>

              {/* Role description */}
              <p className="text-[11px] text-[var(--fg-dim)] italic leading-snug">
                {getRarityRole(sharedCount)}
              </p>
            </div>
          ))}
        </div>

        {signatureCompounds.length === 0 && (
          <div className="text-center py-8 text-[var(--fg-dim)] text-sm">
            No compound data available
          </div>
        )}
      </section>
    </div>
  );
}
