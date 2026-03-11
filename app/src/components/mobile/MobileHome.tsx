import { useState, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Search } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { getCuisineFlag } from '../../utils/cuisineFlags';
import type { Ingredient } from '../../types/flavor';

gsap.registerPlugin(useGSAP);

interface Props {
  onSelectIngredient: (id: string) => void;
}

function IngredientChip({ ingredient, onClick }: { ingredient: Ingredient; onClick: () => void }) {
  const [imgError, setImgError] = useState(false);
  const color = groupColor(getFoodGroup(ingredient.category).groupId);
  const imageUrl = getIngredientImageUrl(ingredient.name);

  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2.5 px-3 py-2.5 bg-white border border-[var(--border-light)] rounded-xl active:scale-[0.97] transition-transform"
    >
      <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-[#eee]">
        {!imgError ? (
          <img src={imageUrl} alt={ingredient.name} className="w-full h-full object-cover" onError={() => setImgError(true)} />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-base font-bold" style={{ color: color + '80' }}>
            {ingredient.name[0]?.toUpperCase()}
          </div>
        )}
      </div>
      <div className="text-left min-w-0">
        <div className="text-[13px] font-semibold text-[var(--fg)] truncate">{ingredient.name}</div>
        <div className="flex items-center gap-1 mt-0.5">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
          <span className="text-[10px] text-[var(--fg-dim)] truncate">{ingredient.category}</span>
        </div>
      </div>
    </button>
  );
}

export function MobileHome({ onSelectIngredient }: Props) {
  const ingredients = useFlavorStore((s) => s.ingredients);
  const pairingIndex = useFlavorStore((s) => s.pairingIndex);
  const allCuisines = useFlavorStore((s) => s.allCuisines);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState<string | null>(null);
  const heroRef = useRef<HTMLDivElement>(null);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const q = searchQuery.toLowerCase();
    return ingredients.filter((i) => i.name.toLowerCase().includes(q)).slice(0, 20);
  }, [searchQuery, ingredients]);

  const popularIngredients = useMemo(() => {
    return [...ingredients]
      .sort((a, b) => (pairingIndex.get(b.id)?.length || 0) - (pairingIndex.get(a.id)?.length || 0))
      .slice(0, 12);
  }, [ingredients, pairingIndex]);

  const surprisingPairs = useMemo(() => {
    // Cross-group pairings with high overlap
    const pairs: { a: Ingredient; b: Ingredient; score: number }[] = [];
    for (const ing of ingredients) {
      const ps = pairingIndex.get(ing.id) || [];
      for (const p of ps) {
        if (p.overlapScore < 0.2) continue;
        const otherId = p.ingredientA === ing.id ? p.ingredientB : p.ingredientA;
        const other = ingredients.find((x) => x.id === otherId);
        if (!other) continue;
        if (getFoodGroup(ing.category).groupId === getFoodGroup(other.category).groupId) continue;
        if (pairs.length < 6) {
          pairs.push({ a: ing, b: other, score: p.overlapScore });
        }
      }
      if (pairs.length >= 6) break;
    }
    return pairs;
  }, [ingredients, pairingIndex]);

  const cuisineIngredients = useMemo(() => {
    if (!selectedCuisine) return null;
    return ingredients.filter((i) => i.cuisines.includes(selectedCuisine)).slice(0, 20);
  }, [ingredients, selectedCuisine]);

  useGSAP(() => {
    if (!heroRef.current) return;
    gsap.from('[data-m-hero]', { y: 20, opacity: 0, duration: 0.5, stagger: 0.06, ease: 'power3.out' });
  }, { scope: heroRef });

  const topCuisines = allCuisines.slice(0, 10);

  return (
    <div ref={heroRef} className="min-h-screen bg-[var(--bg)] pb-20">
      {/* Header */}
      <div className="px-5 pt-12 pb-6" data-m-hero>
        <h1 className="text-2xl font-bold text-[var(--fg)]">TasteDNA</h1>
        <p className="text-sm text-[var(--fg-muted)] mt-1">Explore flavor compound connections</p>
      </div>

      {/* Search */}
      <div className="px-5 mb-5" data-m-hero>
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-dim)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setSelectedCuisine(null); }}
            placeholder="Search ingredients..."
            className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-[var(--border)] rounded-xl text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none focus:border-[var(--fg-muted)]"
          />
        </div>
      </div>

      {/* Search results */}
      {searchResults ? (
        <div className="px-5">
          <div className="text-[11px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-3">
            {searchResults.length} result{searchResults.length !== 1 ? 's' : ''}
          </div>
          {searchResults.length === 0 ? (
            <div className="text-center py-12 text-[var(--fg-dim)] text-sm">
              No ingredients match "{searchQuery}"
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {searchResults.map((i) => (
                <IngredientChip key={i.id} ingredient={i} onClick={() => onSelectIngredient(i.id)} />
              ))}
            </div>
          )}
        </div>
      ) : cuisineIngredients ? (
        <div className="px-5">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[11px] font-bold tracking-wider text-[var(--fg-dim)] uppercase">
              {getCuisineFlag(selectedCuisine!)} {selectedCuisine} ingredients
            </div>
            <button onClick={() => setSelectedCuisine(null)} className="text-[11px] text-[var(--fg-muted)]">
              Back
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {cuisineIngredients.map((i) => (
              <IngredientChip key={i.id} ingredient={i} onClick={() => onSelectIngredient(i.id)} />
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Cuisine chips */}
          <div className="px-5 mb-6" data-m-hero>
            <div className="text-[10px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-2">
              Explore by cuisine
            </div>
            <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
              {topCuisines.map((c) => (
                <button
                  key={c}
                  onClick={() => setSelectedCuisine(c)}
                  className="shrink-0 px-3 py-2 bg-white border border-[var(--border-light)] rounded-lg text-[12px] font-medium text-[var(--fg-muted)] active:scale-[0.97] transition-transform"
                >
                  {getCuisineFlag(c)} {c}
                </button>
              ))}
            </div>
          </div>

          {/* Surprising pairs */}
          {surprisingPairs.length > 0 && (
            <div className="px-5 mb-6" data-m-hero>
              <div className="text-[10px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-2">
                Surprising pairings
              </div>
              <div className="flex gap-3 overflow-x-auto hide-scrollbar pb-1">
                {surprisingPairs.map(({ a, b, score }, i) => (
                  <button
                    key={i}
                    onClick={() => onSelectIngredient(a.id)}
                    className="shrink-0 w-[160px] p-3 bg-white border border-[var(--border-light)] rounded-xl text-left active:scale-[0.97] transition-transform"
                  >
                    <div className="text-[12px] font-semibold text-[var(--fg)]">{a.name} + {b.name}</div>
                    <div className="text-[10px] text-[var(--fg-muted)] mt-1">{Math.round(score * 100)}% compound overlap</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Popular */}
          <div className="px-5" data-m-hero>
            <div className="text-[10px] font-bold tracking-wider text-[var(--fg-dim)] uppercase mb-2">
              Popular ingredients
            </div>
            <div className="grid grid-cols-1 gap-2">
              {popularIngredients.map((i) => (
                <IngredientChip key={i.id} ingredient={i} onClick={() => onSelectIngredient(i.id)} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
