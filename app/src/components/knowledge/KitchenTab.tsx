import { useRef, useMemo, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  ChefHat,
  Flame,
  Globe,
  HelpCircle,
  Leaf,
  Snowflake,
  Sun,
  TreeDeciduous,
  Flower2,
} from 'lucide-react';
import type { Ingredient, PairingIndexEntry } from '../../types/flavor';
import type { PairingDetail } from '../../hooks/useIngredientDetails';
import { useFlavorStore } from '../../store/flavorStore';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';

gsap.registerPlugin(useGSAP);

// ---------- constants ----------

const TOTAL_RECIPES = 2_231_142;

const REGIONS: Record<string, string[]> = {
  'East Asian': ['Chinese', 'Japanese', 'Korean', 'East Asian'],
  'South Asian': ['Indian', 'Pakistani', 'Bangladeshi', 'Sri Lankan'],
  'Southeast Asian': ['Thai', 'Vietnamese', 'Indonesian', 'Malaysian', 'Filipino'],
  'European': [
    'French', 'Italian', 'Spanish', 'German', 'British', 'Greek', 'Scandinavian',
    'Eastern European', 'Dutch', 'Belgian', 'Austrian', 'Swiss', 'Irish', 'Portuguese', 'Iberian',
  ],
  'American': [
    'American', 'Mexican', 'Cajun/Creole', 'Southern/Soul Food', 'Southwestern',
    'Canadian', 'Central & South American', 'South American', 'Caribbean',
  ],
  'Middle Eastern': ['Middle Eastern', 'Turkish', 'Lebanese', 'Iranian', 'Israeli'],
  'African': ['African', 'Moroccan', 'North African', 'East African', 'West African', 'South African'],
};

/** Reverse map: cuisine name → region */
const CUISINE_TO_REGION = new Map<string, string>();
for (const [region, cuisines] of Object.entries(REGIONS)) {
  for (const c of cuisines) CUISINE_TO_REGION.set(c, region);
}

const SEASON_META: { key: string; label: string; icon: typeof Leaf; color: string }[] = [
  { key: 'spring', label: 'Spring', icon: Flower2, color: '#81b29a' },
  { key: 'summer', label: 'Summer', icon: Sun, color: '#e07a5f' },
  { key: 'fall', label: 'Fall', icon: TreeDeciduous, color: '#e76f51' },
  { key: 'winter', label: 'Winter', icon: Snowflake, color: '#264653' },
];

// ---------- helpers ----------

/** Format large numbers with commas */
function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

// ---------- component ----------

interface Props {
  ingredient: Ingredient;
  pairings: PairingDetail[];
  onNavigate: (id: string) => void;
}

export function KitchenTab({ ingredient, pairings, onNavigate }: Props) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const rankRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const pairingLookup = useFlavorStore((s) => s.pairingLookup);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);

  // ---------- recipe intelligence ----------

  const pop = ingredient.recipePopularity;

  // ---------- top recipe partners ----------

  const topPartners = useMemo(() => {
    return [...pairings]
      .filter((p) => (p.pairing.recipeCount ?? 0) > 0)
      .sort((a, b) => (b.pairing.recipeCount ?? 0) - (a.pairing.recipeCount ?? 0))
      .slice(0, 10);
  }, [pairings]);

  // ---------- culinary mysteries ----------

  const mysteries = useMemo(() => {
    return pairings
      .filter(
        (p) =>
          (p.pairing.recipeCooccurrence ?? 0) > 0.05 &&
          p.pairing.overlapScore < 0.15,
      )
      .sort((a, b) => (b.pairing.recipeCooccurrence ?? 0) - (a.pairing.recipeCooccurrence ?? 0))
      .slice(0, 5);
  }, [pairings]);

  // ---------- cuisine atlas ----------

  interface RegionData {
    region: string;
    total: number;
    cuisines: { name: string; freq: number }[];
  }

  const regionData = useMemo(() => {
    /** Aggregate cuisine frequencies across all pairings + own cuisines */
    const freqMap = new Map<string, number>();

    // baseline from ingredient.cuisines
    for (const c of ingredient.cuisines) {
      freqMap.set(c, (freqMap.get(c) || 0) + 1);
    }

    // from pairings
    for (const pd of pairings) {
      for (const [cuisine, freq] of Object.entries(pd.pairing.cuisineFrequency)) {
        freqMap.set(cuisine, (freqMap.get(cuisine) || 0) + freq);
      }
    }

    // group by region
    const regionMap = new Map<string, Map<string, number>>();
    for (const [cuisine, freq] of freqMap) {
      const region = CUISINE_TO_REGION.get(cuisine);
      if (!region) continue;
      if (!regionMap.has(region)) regionMap.set(region, new Map());
      regionMap.get(region)!.set(cuisine, (regionMap.get(region)!.get(cuisine) || 0) + freq);
    }

    const result: RegionData[] = [];
    for (const [region, cuisineMap] of regionMap) {
      const cuisines = [...cuisineMap.entries()]
        .map(([name, freq]) => ({ name, freq }))
        .sort((a, b) => b.freq - a.freq);
      const total = cuisines.reduce((s, c) => s + c.freq, 0);
      result.push({ region, total, cuisines });
    }

    return result.sort((a, b) => b.total - a.total);
  }, [ingredient.cuisines, pairings]);

  // ---------- GSAP animations ----------

  useGSAP(
    () => {
      if (!sectionRef.current) return;

      // Rank count-up
      if (pop && rankRef.current) {
        const target = { val: 0 };
        gsap.to(target, {
          val: pop.rank,
          duration: 1.2,
          ease: 'power2.out',
          onUpdate: () => {
            if (rankRef.current) {
              rankRef.current.textContent = `#${Math.round(target.val)}`;
            }
          },
        });
      }

      // Rank bar
      if (pop && barRef.current) {
        gsap.from(barRef.current, {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: 0.8,
          ease: 'power3.out',
        });
      }

      // Partner rows
      const partnerRows = sectionRef.current.querySelectorAll('[data-partner-row]');
      if (partnerRows.length > 0) {
        gsap.from(partnerRows, {
          y: 12,
          opacity: 0,
          duration: 0.4,
          stagger: 0.04,
          ease: 'power3.out',
        });
      }

      // Mystery cards
      const mysteryCards = sectionRef.current.querySelectorAll('[data-mystery-card]');
      if (mysteryCards.length > 0) {
        gsap.from(mysteryCards, {
          scale: 0.95,
          opacity: 0,
          duration: 0.4,
          stagger: 0.06,
          ease: 'power3.out',
        });
      }

      // Cuisine cards
      const cuisineCards = sectionRef.current.querySelectorAll('[data-cuisine-card]');
      if (cuisineCards.length > 0) {
        gsap.from(cuisineCards, {
          y: 12,
          opacity: 0,
          duration: 0.4,
          stagger: 0.04,
          ease: 'power3.out',
        });
      }
    },
    { scope: sectionRef, dependencies: [ingredient.id] },
  );

  // ---------- image error state ----------

  const [imgErrors, setImgErrors] = useState<Set<string>>(new Set());
  const markImgError = (id: string) =>
    setImgErrors((prev) => new Set(prev).add(id));

  // ---------- render ----------

  return (
    <div ref={sectionRef} className="px-8 py-6 space-y-8">
      {/* ===== 1. Recipe Intelligence ===== */}
      <section>
        <h3 className="text-lg font-bold text-[var(--fg)] mb-1 flex items-center gap-2">
          <ChefHat size={18} className="text-amber-500" />
          Recipe Intelligence
        </h3>

        {!pop ? (
          <p className="text-sm text-[var(--fg-dim)] mt-2">
            No recipe data available for this ingredient.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {/* Rank display */}
            <div className="flex items-baseline gap-2">
              <span
                ref={rankRef}
                className="text-4xl font-black text-[var(--fg)]"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                #0
              </span>
              <span className="text-sm text-[var(--fg-muted)]">
                out of 936 ingredients
              </span>
            </div>

            {/* Rank bar */}
            <div className="h-2.5 w-full rounded-full bg-[var(--border-light)] overflow-hidden">
              <div
                ref={barRef}
                className="h-full rounded-full"
                style={{
                  width: `${pop.score * 100}%`,
                  background: 'linear-gradient(90deg, #f59e0b, #d97706)',
                }}
              />
            </div>

            {/* Recipe count + percentage */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--fg-muted)]">
              <span>
                Appears in <strong className="text-[var(--fg)]">{fmt(pop.count)}</strong> recipes
                out of 2.2M
              </span>
              <span className="text-[var(--fg-dim)]">
                {((pop.count / TOTAL_RECIPES) * 100).toFixed(2)}% of all recipes
              </span>
            </div>
          </div>
        )}
      </section>

      {/* ===== 2. Top Recipe Partners ===== */}
      <section>
        <h3 className="text-lg font-bold text-[var(--fg)] mb-1 flex items-center gap-2">
          <Flame size={18} className="text-rose-500" />
          Most Cooked With
        </h3>
        <p className="text-sm text-[var(--fg-muted)] mb-3">
          Top partners by recipe co-occurrence
        </p>

        {topPartners.length === 0 ? (
          <p className="text-sm text-[var(--fg-dim)]">No recipe co-occurrence data available.</p>
        ) : (
          <div className="space-y-1.5">
            {topPartners.map((pd) => {
              const ing = pd.ingredient;
              const imgUrl = getIngredientImageUrl(ing.name);
              const color = groupColor(getFoodGroup(ing.category).groupId);
              const recipeCount = pd.pairing.recipeCount ?? 0;
              const overlapPct = Math.round(pd.pairing.overlapScore * 100);

              return (
                <div
                  key={ing.id}
                  data-partner-row
                  className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border-light)] hover:border-[var(--border)] cursor-pointer transition-colors"
                  onClick={() => onNavigate(ing.id)}
                >
                  {/* Image */}
                  <div
                    className="w-8 h-8 rounded-full shrink-0 overflow-hidden border-2 flex items-center justify-center text-[10px] font-bold"
                    style={{
                      borderColor: color,
                      backgroundColor: imgErrors.has(ing.id) ? `${color}22` : 'transparent',
                      color,
                    }}
                  >
                    {imgErrors.has(ing.id) ? (
                      ing.name.charAt(0).toUpperCase()
                    ) : (
                      <img
                        src={imgUrl}
                        alt={ing.name}
                        className="w-full h-full object-cover"
                        onError={() => markImgError(ing.id)}
                      />
                    )}
                  </div>

                  {/* Name + recipe stat */}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-[var(--fg)] truncate">
                      {ing.name}
                    </div>
                    <div className="text-[11px] text-[var(--fg-muted)]">
                      {fmt(recipeCount)} recipes together
                    </div>
                  </div>

                  {/* Compound overlap pill */}
                  <span
                    className="shrink-0 px-2 py-0.5 text-[10px] font-medium rounded-full border"
                    style={{
                      borderColor: `${color}44`,
                      backgroundColor: `${color}11`,
                      color,
                    }}
                  >
                    {overlapPct}% overlap
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ===== 3. Culinary Mysteries ===== */}
      <section>
        <h3 className="text-lg font-bold text-[var(--fg)] mb-1 flex items-center gap-2">
          <HelpCircle size={18} className="text-violet-500" />
          Culinary Mysteries
        </h3>
        <p className="text-sm text-[var(--fg-muted)] mb-3">
          Pairings that work in kitchens but chemistry can&apos;t fully explain
        </p>

        {mysteries.length === 0 ? (
          <p className="text-sm text-[var(--fg-dim)] italic">
            No mysteries — this ingredient&apos;s pairings are well-explained by flavor chemistry.
          </p>
        ) : (
          <div className="space-y-2">
            {mysteries.map((pd) => {
              const ing = pd.ingredient;
              const imgUrl = getIngredientImageUrl(ing.name);
              const color = groupColor(getFoodGroup(ing.category).groupId);
              const overlapPct = pd.pairing.overlapScore * 100;
              const recipePct = (pd.pairing.recipeCooccurrence ?? 0) * 100;
              const recipeCount = pd.pairing.recipeCount ?? 0;

              return (
                <div
                  key={ing.id}
                  data-mystery-card
                  className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[var(--bg)] border border-[var(--border-light)] hover:border-[var(--border)] cursor-pointer transition-colors"
                  onClick={() => onNavigate(ing.id)}
                >
                  {/* Image */}
                  <div
                    className="w-8 h-8 rounded-full shrink-0 overflow-hidden border-2 flex items-center justify-center text-[10px] font-bold"
                    style={{
                      borderColor: color,
                      backgroundColor: imgErrors.has(ing.id) ? `${color}22` : 'transparent',
                      color,
                    }}
                  >
                    {imgErrors.has(ing.id) ? (
                      ing.name.charAt(0).toUpperCase()
                    ) : (
                      <img
                        src={imgUrl}
                        alt={ing.name}
                        className="w-full h-full object-cover"
                        onError={() => markImgError(ing.id)}
                      />
                    )}
                  </div>

                  {/* Name + mystery gap viz */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[var(--fg)] truncate">
                        {ing.name}
                      </span>
                      <span className="text-[11px] text-[var(--fg-muted)] shrink-0 ml-2">
                        {fmt(recipeCount)} recipes
                      </span>
                    </div>

                    {/* Mystery gap bars */}
                    <div className="flex items-center gap-2">
                      {/* Compound bar (small, gray) */}
                      <div className="flex-1 flex items-center gap-1.5">
                        <span className="text-[10px] text-[var(--fg-dim)] w-14 shrink-0">
                          Compound
                        </span>
                        <div className="flex-1 h-1.5 rounded-full bg-[var(--border-light)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--fg-dim)]"
                            style={{ width: `${Math.max(overlapPct, 2)}%` }}
                          />
                        </div>
                      </div>

                      {/* Recipe bar (larger, rose) */}
                      <div className="flex-1 flex items-center gap-1.5">
                        <span className="text-[10px] text-[var(--fg-dim)] w-14 shrink-0">
                          Recipe
                        </span>
                        <div className="flex-1 h-1.5 rounded-full bg-[var(--border-light)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-rose-400"
                            style={{ width: `${Math.max(recipePct, 2)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ===== 4. Cuisine Atlas ===== */}
      <section>
        <h3 className="text-lg font-bold text-[var(--fg)] mb-1 flex items-center gap-2">
          <Globe size={18} className="text-teal-500" />
          Cuisine Atlas
        </h3>
        <p className="text-sm text-[var(--fg-muted)] mb-3">
          Where <strong>{ingredient.name}</strong> appears across world cuisines
        </p>

        {regionData.length === 0 ? (
          <p className="text-sm text-[var(--fg-dim)]">No cuisine data available.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {regionData.map((rd) => (
              <div
                key={rd.region}
                data-cuisine-card
                className="px-3 py-3 rounded-xl bg-[var(--bg)] border border-[var(--border-light)]"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-[var(--fg)]">
                    {rd.region}
                  </span>
                  <span className="text-[11px] text-[var(--fg-dim)]">
                    {fmt(rd.total)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {rd.cuisines.slice(0, 3).map((c) => (
                    <span
                      key={c.name}
                      className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-[var(--bg-panel)] border border-[var(--border-light)] text-[var(--fg-muted)]"
                    >
                      {c.name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ===== 5. Seasonal Profile ===== */}
      <section>
        <h3 className="text-lg font-bold text-[var(--fg)] mb-1 flex items-center gap-2">
          <Leaf size={18} className="text-emerald-500" />
          Seasonal Profile
        </h3>

        {!ingredient.season ? (
          <p className="text-sm text-[var(--fg-dim)] mt-2">Available year-round</p>
        ) : (
          <div className="flex items-center gap-2 mt-3">
            {SEASON_META.map((s) => {
              const active = ingredient.season!.includes(s.key);
              const Icon = s.icon;
              return (
                <div
                  key={s.key}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border transition-colors ${
                    active
                      ? 'border-transparent'
                      : 'border-[var(--border-light)] opacity-30'
                  }`}
                  style={
                    active
                      ? { backgroundColor: `${s.color}18`, borderColor: `${s.color}44` }
                      : undefined
                  }
                >
                  <Icon size={14} style={{ color: active ? s.color : undefined }} />
                  <span
                    className="text-xs font-medium"
                    style={{ color: active ? s.color : 'var(--fg-dim)' }}
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
