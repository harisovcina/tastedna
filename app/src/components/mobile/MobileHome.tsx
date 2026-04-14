import { useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Search, ChevronRight, LogIn } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { useAuthStore } from '../../store/authStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { getFlavorColor } from '../../utils/flavorColors';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import type { Ingredient, Compound } from '../../types/flavor';

gsap.registerPlugin(useGSAP);

interface Props {
  onSelectIngredient: (id: string) => void;
}

// ── Constants ──

const SPECTRUM_COLORS = [
  '#e07a5f', '#81b29a', '#2a9d8f', '#e76f51', '#c084fc',
  '#bc6c25', '#f2cc8f', '#dda15e', '#a44a3f', '#264653',
  '#3d405b', '#606c38',
];

const FOOD_GROUPS_DISPLAY = [
  { id: 0, name: 'Fruit' },
  { id: 1, name: 'Vegetables' },
  { id: 2, name: 'Herbs' },
  { id: 3, name: 'Spices' },
  { id: 4, name: 'Aromatics' },
  { id: 5, name: 'Nuts & Legumes' },
  { id: 6, name: 'Grains' },
  { id: 7, name: 'Dairy' },
  { id: 8, name: 'Meat' },
  { id: 9, name: 'Seafood' },
  { id: 10, name: 'Beverages' },
];

// ── Sub-components ──

/** Compact flavor distribution bar */
function FlavorMiniBar({ ingredient, compoundMap }: { ingredient: Ingredient; compoundMap: Map<string, Compound> }) {
  const flavors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cid of ingredient.compoundIds) {
      const c = compoundMap.get(cid);
      if (!c) continue;
      for (const fp of c.flavorProfile) {
        const lower = fp.toLowerCase();
        counts.set(lower, (counts.get(lower) || 0) + 1);
      }
    }
    const total = [...counts.values()].reduce((s, c) => s + c, 0) || 1;
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, pct: count / total, color: getFlavorColor(name) }));
  }, [ingredient, compoundMap]);

  if (flavors.length === 0) return null;

  return (
    <div className="h-1 flex rounded-full overflow-hidden">
      {flavors.map((f) => (
        <div
          key={f.name}
          className="h-full"
          style={{ width: `${Math.max(f.pct * 100, 8)}%`, backgroundColor: f.color }}
        />
      ))}
    </div>
  );
}

/** Grid card for an ingredient — image, name, category, flavor bar */
function IngredientCard({
  ingredient,
  compoundMap,
  pairingCount,
  onClick,
}: {
  ingredient: Ingredient;
  compoundMap: Map<string, Compound>;
  pairingCount: number;
  onClick: () => void;
}) {
  const [imgError, setImgError] = useState(false);
  const color = groupColor(getFoodGroup(ingredient.category).groupId);
  const imageUrl = getIngredientImageUrl(ingredient.name);

  return (
    <button
      onClick={onClick}
      className="bg-white border border-[var(--border-light)] rounded-2xl overflow-hidden text-left active:scale-[0.97] transition-transform w-full"
    >
      {/* Food-group color accent */}
      <div className="h-1 w-full" style={{ backgroundColor: color }} />

      {/* Image */}
      <div className="aspect-square bg-[#f3f4f6] relative overflow-hidden">
        {!imgError ? (
          <img
            src={imageUrl}
            alt={ingredient.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
            loading="lazy"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-3xl font-bold"
            style={{ color: color + '40', backgroundColor: color + '08' }}
          >
            {ingredient.name[0]?.toUpperCase()}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-3 space-y-1.5">
        <div className="text-[13px] font-bold text-[var(--fg)] truncate">{ingredient.name}</div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
          <span className="text-[11px] text-[var(--fg-dim)] truncate">{ingredient.category}</span>
        </div>
        <FlavorMiniBar ingredient={ingredient} compoundMap={compoundMap} />
        <div className="text-[11px] text-[var(--fg-dim)] font-mono">{pairingCount} pairings</div>
      </div>
    </button>
  );
}

/** Large featured ingredient card */
function SpotlightCard({
  ingredient,
  compoundMap,
  pairingCount,
  onClick,
}: {
  ingredient: Ingredient;
  compoundMap: Map<string, Compound>;
  pairingCount: number;
  onClick: () => void;
}) {
  const [imgError, setImgError] = useState(false);
  const color = groupColor(getFoodGroup(ingredient.category).groupId);
  const imageUrl = getIngredientImageUrl(ingredient.name);

  return (
    <button
      onClick={onClick}
      className="w-full flex items-stretch bg-white border border-[var(--border-light)] rounded-2xl overflow-hidden active:scale-[0.98] transition-transform text-left"
    >
      {/* Image */}
      <div className="w-28 shrink-0 bg-[#f3f4f6] relative">
        {!imgError ? (
          <img
            src={imageUrl}
            alt={ingredient.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-4xl font-bold"
            style={{ color: color + '30', backgroundColor: color + '08' }}
          >
            {ingredient.name[0]?.toUpperCase()}
          </div>
        )}
        {/* Color bar on left edge */}
        <div className="absolute left-0 top-0 bottom-0 w-1" style={{ backgroundColor: color }} />
      </div>

      {/* Info */}
      <div className="flex-1 py-4 pr-4 pl-4">
        <div className="text-[11px] font-bold tracking-wider text-amber-600 uppercase mb-1">Spotlight</div>
        <div className="text-lg font-bold text-[var(--fg)]">{ingredient.name}</div>
        <div className="flex items-center gap-1.5 mt-1">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
          <span className="text-[12px] text-[var(--fg-muted)]">{ingredient.category}</span>
        </div>
        <div className="mt-3">
          <FlavorMiniBar ingredient={ingredient} compoundMap={compoundMap} />
        </div>
        <div className="flex items-center justify-between mt-3">
          <span className="text-[11px] font-mono text-[var(--fg-dim)]">{pairingCount} pairings</span>
          <ChevronRight size={14} className="text-[var(--fg-dim)]" />
        </div>
      </div>
    </button>
  );
}

/** Surprising pairing card */
function PairCard({
  ingredientA,
  ingredientB,
  score,
  shared,
  onClick,
}: {
  ingredientA: Ingredient;
  ingredientB: Ingredient;
  score: number;
  shared: number;
  onClick: () => void;
}) {
  const colorA = groupColor(getFoodGroup(ingredientA.category).groupId);
  const colorB = groupColor(getFoodGroup(ingredientB.category).groupId);

  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 p-3.5 bg-white border border-[var(--border-light)] rounded-2xl active:scale-[0.98] transition-transform text-left"
    >
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: colorA }} />
        <span className="text-[13px] font-semibold text-[var(--fg)] truncate">{ingredientA.name}</span>
        <span className="text-[11px] text-[var(--fg-dim)] shrink-0">+</span>
        <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: colorB }} />
        <span className="text-[13px] font-semibold text-[var(--fg)] truncate">{ingredientB.name}</span>
      </div>
      <div className="text-right shrink-0">
        <div className="text-[12px] font-bold text-amber-600 tabular-nums">{Math.round(score * 100)}%</div>
        <div className="text-[11px] text-[var(--fg-dim)]">{shared} shared</div>
      </div>
    </button>
  );
}

// ── Main Component ──

export function MobileHome({ onSelectIngredient }: Props) {
  const ingredients = useFlavorStore((s) => s.ingredients);
  const compoundMap = useFlavorStore((s) => s.compoundMap);
  const compounds = useFlavorStore((s) => s.compounds);
  const pairingLookup = useFlavorStore((s) => s.pairingLookup);
  const pairingIndex = useFlavorStore((s) => s.pairingIndex);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Search results
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const q = searchQuery.toLowerCase();
    return ingredients.filter((i) => i.name.toLowerCase().includes(q)).slice(0, 20);
  }, [searchQuery, ingredients]);

  // Popular ingredients (by pairing count)
  const popularIngredients = useMemo(() => {
    return [...ingredients]
      .sort((a, b) => (pairingLookup.get(b.id)?.length || 0) - (pairingLookup.get(a.id)?.length || 0))
      .slice(0, 16);
  }, [ingredients, pairingLookup]);

  // Category-filtered ingredients
  const categoryIngredients = useMemo(() => {
    if (selectedCategory === null) return null;
    return ingredients
      .filter((i) => getFoodGroup(i.category).groupId === selectedCategory)
      .sort((a, b) => (pairingLookup.get(b.id)?.length || 0) - (pairingLookup.get(a.id)?.length || 0))
      .slice(0, 12);
  }, [selectedCategory, ingredients, pairingLookup]);

  // Daily spotlight (rotates from top 5)
  const spotlight = useMemo(() => {
    if (popularIngredients.length === 0) return null;
    const dayIndex = new Date().getDate() % Math.min(5, popularIngredients.length);
    return popularIngredients[dayIndex];
  }, [popularIngredients]);

  // Surprising cross-category pairs — diverse, high-score, no repeated ingredients
  const surprisingPairs = useMemo(() => {
    const ingredientMap = useFlavorStore.getState().ingredientMap;
    const candidates: { a: Ingredient; b: Ingredient; score: number; shared: number; groupA: number; groupB: number }[] = [];
    const seenPairs = new Set<string>();
    for (const ing of ingredients) {
      const groupA = getFoodGroup(ing.category).groupId;
      for (const p of pairingLookup.get(ing.id) || []) {
        if (p.s < 0.25) continue;
        const otherId = p.a === ing.id ? p.b : p.a;
        const key = [ing.id, otherId].sort().join(':');
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);
        const other = ingredientMap.get(otherId);
        if (!other) continue;
        const groupB = getFoodGroup(other.category).groupId;
        if (groupA === groupB) continue;
        candidates.push({ a: ing, b: other, score: p.s, shared: p.n, groupA, groupB });
      }
    }
    // Sort by score, then pick diverse results (unique group combos + unique ingredients)
    candidates.sort((a, b) => b.score - a.score);
    const usedGroups = new Set<string>();
    const usedIngredients = new Set<string>();
    const picks: typeof candidates = [];
    for (const c of candidates) {
      if (usedIngredients.has(c.a.id) || usedIngredients.has(c.b.id)) continue;
      const groupKey = [c.groupA, c.groupB].sort().join(':');
      if (usedGroups.has(groupKey)) continue;
      usedGroups.add(groupKey);
      usedIngredients.add(c.a.id);
      usedIngredients.add(c.b.id);
      picks.push(c);
      if (picks.length >= 4) break;
    }
    return picks;
  }, [ingredients, pairingLookup]);

  // Which grid to display
  const displayGrid = categoryIngredients ?? popularIngredients;
  const gridTitle =
    selectedCategory !== null
      ? FOOD_GROUPS_DISPLAY.find((g) => g.id === selectedCategory)?.name ?? 'Ingredients'
      : 'Popular';

  // GSAP staggered entrance
  useGSAP(
    () => {
      if (!rootRef.current) return;
      gsap.from('[data-reveal]', {
        y: 40,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: 'back.out(1.7)',
      });
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef} className="min-h-screen bg-[var(--bg)] pb-24">
      {/* ── Flavor spectrum strip ── */}
      <div className="flex h-1" data-reveal>
        {SPECTRUM_COLORS.map((color, i) => (
          <div key={i} className="flex-1 h-full" style={{ backgroundColor: color }} />
        ))}
      </div>

      {/* ── Hero section ── */}
      <div
        className="px-5 pt-10 pb-6"
        style={{
          background:
            'linear-gradient(165deg, rgba(251,191,36,0.07) 0%, rgba(229,117,71,0.04) 40%, transparent 80%)',
        }}
      >
        <div className="flex items-start justify-between" data-reveal>
          <div>
            <h1 className="text-3xl font-extrabold text-[var(--fg)] tracking-tight">
              Taste
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-600 to-orange-500">DNA</span>
            </h1>
            <p className="text-sm text-[var(--fg-muted)] mt-1 font-medium">
              The molecular science of flavor
            </p>
          </div>
          <MobileAuthButton />
        </div>
        <div className="flex gap-3 mt-3 text-[11px] font-mono text-[var(--fg-dim)]" data-reveal>
          <span>{ingredients.length.toLocaleString()} ingredients</span>
          <span className="text-[var(--border)]">/</span>
          <span>{compounds.length.toLocaleString()} compounds</span>
          <span className="text-[var(--border)]">/</span>
          <span>{pairingIndex.length.toLocaleString()} pairings</span>
        </div>
      </div>

      {/* ── Search bar ── */}
      <div className="px-5 mb-5" data-reveal>
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-dim)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSelectedCategory(null);
            }}
            placeholder={`Search ${ingredients.length} ingredients...`}
            className="w-full pl-10 pr-4 py-3.5 text-sm bg-white/80 backdrop-blur-sm border border-[var(--border)] rounded-2xl text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
          />
        </div>
      </div>

      {/* ── Search results mode ── */}
      {searchResults ? (
        <div className="px-5">
          <div className="text-[11px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-3">
            {searchResults.length} result{searchResults.length !== 1 ? 's' : ''}
          </div>
          {searchResults.length === 0 ? (
            <div className="text-center py-12 text-[var(--fg-dim)] text-sm">
              No ingredients match &ldquo;{searchQuery}&rdquo;
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {searchResults.map((i) => (
                <IngredientCard
                  key={i.id}
                  ingredient={i}
                  compoundMap={compoundMap}
                  pairingCount={pairingLookup.get(i.id)?.length || 0}
                  onClick={() => onSelectIngredient(i.id)}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* ── Category pills ── */}
          <div className="mb-5 px-5" data-reveal>
            <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
              {FOOD_GROUPS_DISPLAY.map((group) => {
                const isActive = selectedCategory === group.id;
                const color = groupColor(group.id);
                return (
                  <button
                    key={group.id}
                    onClick={() => setSelectedCategory(isActive ? null : group.id)}
                    className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full border text-[12px] font-semibold transition-all active:scale-[0.96] ${
                      isActive
                        ? 'text-white border-transparent shadow-sm'
                        : 'bg-white border-[var(--border-light)] text-[var(--fg-muted)]'
                    }`}
                    style={isActive ? { backgroundColor: color } : undefined}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: isActive ? '#fff' : color }}
                    />
                    {group.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Spotlight card (only when not filtering) ── */}
          {selectedCategory === null && spotlight && (
            <div className="px-5 mb-6" data-reveal>
              <SpotlightCard
                ingredient={spotlight}
                compoundMap={compoundMap}
                pairingCount={pairingLookup.get(spotlight.id)?.length || 0}
                onClick={() => onSelectIngredient(spotlight.id)}
              />
            </div>
          )}

          {/* ── Unexpected pairings ── */}
          {selectedCategory === null && surprisingPairs.length > 0 && (
            <div className="px-5 mb-6" data-reveal>
              <div className="text-[11px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-3">
                Unexpected Pairings
              </div>
              <div className="space-y-2.5">
                {surprisingPairs.map(({ a, b, score, shared }, i) => (
                  <PairCard
                    key={i}
                    ingredientA={a}
                    ingredientB={b}
                    score={score}
                    shared={shared}
                    onClick={() => onSelectIngredient(a.id)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* ── Ingredient grid ── */}
          <div className="px-5" data-reveal>
            <div className="text-[11px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-3">
              {gridTitle}
            </div>
            <div className="grid grid-cols-2 gap-3">
              {displayGrid.map((i) => (
                <IngredientCard
                  key={i.id}
                  ingredient={i}
                  compoundMap={compoundMap}
                  pairingCount={pairingLookup.get(i.id)?.length || 0}
                  onClick={() => onSelectIngredient(i.id)}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── Mobile Auth Button ──

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV ? 'http://localhost:3001' : '');

function MobileAuthButton() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  if (user) {
    const displayName = user.displayName || user.username;
    const initials = displayName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);

    return (
      <button
        onClick={() => navigate('/profile')}
        className="flex items-center gap-2 px-3 py-2 rounded-xl
                   bg-white/70 backdrop-blur-sm border border-[var(--border-light)]
                   shadow-sm active:scale-95 transition-transform"
      >
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-full object-cover"
          />
        ) : (
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center text-white text-[11px] font-bold">
            {initials}
          </div>
        )}
        <span className="text-[13px] font-medium text-[var(--fg)] max-w-[80px] truncate">{displayName.split(' ')[0]}</span>
      </button>
    );
  }

  return (
    <button
      onClick={() => { window.location.href = `${API_BASE}/api/auth/google`; }}
      className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl
                 bg-white/70 backdrop-blur-sm border border-[var(--border-light)]
                 shadow-sm active:scale-95 transition-transform
                 text-[13px] font-medium text-[var(--fg-muted)]"
    >
      <LogIn size={14} />
      Log in
    </button>
  );
}
