import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Search, X, Sparkles, ArrowRight } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import type { Ingredient, Pairing } from '../../types/flavor';
import { getFoodGroup } from '../../utils/foodGroups';
import { groupColor } from '../../utils/colors';
import { getIngredientImageUrl } from '../../utils/ingredientImage';

// ── Fuzzy matching for ingredient search ──

function fuzzyMatch(query: string, name: string): boolean {
  const q = query.toLowerCase();
  const n = name.toLowerCase();
  if (n.includes(q)) return true;
  let qi = 0;
  for (let ni = 0; ni < n.length && qi < q.length; ni++) {
    if (n[ni] === q[qi]) qi++;
  }
  return qi === q.length;
}

function matchScore(query: string, name: string): number {
  const q = query.toLowerCase();
  const n = name.toLowerCase();
  if (n === q) return 100;
  if (n.startsWith(q)) return 90;
  if (n.includes(q)) return 80;
  return 50;
}

// ── Smart query engine ──

interface QueryResult {
  type: 'pairings' | 'bridge' | 'compare' | 'search';
  title: string;
  description: string;
  ingredients: { ingredient: Ingredient; score?: number; detail?: string }[];
  sourceIngredient?: Ingredient;
}

const PAIRING_PATTERNS = [
  /what (?:goes|pairs?|works?) (?:well )?with (.+?)[\?\.]?$/i,
  /(?:pair|combine|match) (?:with )?(.+?)[\?\.]?$/i,
  /(.+?) pairings?[\?\.]?$/i,
  /what (?:can i|to) (?:use|pair|cook|make) with (.+?)[\?\.]?$/i,
  /suggest (?:something|ingredients?) for (.+?)[\?\.]?$/i,
  /(.+?) goes well with what[\?\.]?$/i,
];

const BRIDGE_PATTERNS = [
  /(?:bridge|connect|link) (.+?) (?:and|with|to) (.+?)[\?\.]?$/i,
  /what connects (.+?) (?:and|to) (.+?)[\?\.]?$/i,
];

const COMPARE_PATTERNS = [
  /(?:compare) (.+?) (?:and|with|to|vs\.?) (.+?)[\?\.]?$/i,
  /(.+?) vs\.? (.+?)[\?\.]?$/i,
  /(.+?) (?:and|&) (.+?)[\?\.]?$/i,
];

function findIngredient(name: string, ingredients: Ingredient[]): Ingredient | null {
  const q = name.trim().toLowerCase();
  return ingredients.find((i) => i.name.toLowerCase() === q)
    ?? ingredients.find((i) => i.name.toLowerCase().startsWith(q))
    ?? ingredients.find((i) => i.name.toLowerCase().includes(q))
    ?? null;
}

function processQuery(
  query: string,
  ingredients: Ingredient[],
  pairingIndex: Map<string, Pairing[]>,
  ingredientMap: Map<string, Ingredient>,
): QueryResult | null {
  const q = query.trim();
  if (q.length < 2) return null;

  // Check pairing patterns
  for (const pattern of PAIRING_PATTERNS) {
    const match = q.match(pattern);
    if (match) {
      const name = match[match.length === 3 ? 2 : 1];
      const ing = findIngredient(name, ingredients);
      if (ing) return buildPairingResult(ing, pairingIndex, ingredientMap);
    }
  }

  // Check bridge patterns
  for (const pattern of BRIDGE_PATTERNS) {
    const match = q.match(pattern);
    if (match) {
      const ingA = findIngredient(match[1], ingredients);
      const ingB = findIngredient(match[2], ingredients);
      if (ingA && ingB) return buildBridgeResult(ingA, ingB, ingredients, pairingIndex, ingredientMap);
    }
  }

  // Check compare patterns
  for (const pattern of COMPARE_PATTERNS) {
    const match = q.match(pattern);
    if (match) {
      const ingA = findIngredient(match[1], ingredients);
      const ingB = findIngredient(match[2], ingredients);
      if (ingA && ingB) return buildCompareResult(ingA, ingB, pairingIndex, ingredientMap);
    }
  }

  // Fallback: try to find an ingredient directly and show pairings
  const directMatch = findIngredient(q, ingredients);
  if (directMatch) return buildPairingResult(directMatch, pairingIndex, ingredientMap);

  return null;
}

function buildPairingResult(
  ing: Ingredient,
  pairingIndex: Map<string, Pairing[]>,
  ingredientMap: Map<string, Ingredient>,
): QueryResult {
  const pairings = pairingIndex.get(ing.id) || [];
  const sorted = [...pairings].sort((a, b) => b.overlapScore - a.overlapScore);
  const top = sorted.slice(0, 10);

  return {
    type: 'pairings',
    title: `Best pairings for ${ing.name}`,
    description: `${ing.name} has ${pairings.length} pairings. Here are the strongest matches based on shared flavor compounds.`,
    sourceIngredient: ing,
    ingredients: top.map((p) => {
      const otherId = p.ingredientA === ing.id ? p.ingredientB : p.ingredientA;
      const other = ingredientMap.get(otherId)!;
      return {
        ingredient: other,
        score: Math.round(p.overlapScore * 100),
        detail: `${p.sharedCompounds.length} shared compounds`,
      };
    }).filter((r) => r.ingredient),
  };
}

function buildBridgeResult(
  ingA: Ingredient,
  ingB: Ingredient,
  allIngredients: Ingredient[],
  pairingIndex: Map<string, Pairing[]>,
  ingredientMap: Map<string, Ingredient>,
): QueryResult {
  const pairingsA = new Map<string, Pairing>();
  for (const p of pairingIndex.get(ingA.id) || []) {
    const otherId = p.ingredientA === ingA.id ? p.ingredientB : p.ingredientA;
    pairingsA.set(otherId, p);
  }
  const pairingsB = new Map<string, Pairing>();
  for (const p of pairingIndex.get(ingB.id) || []) {
    const otherId = p.ingredientA === ingB.id ? p.ingredientB : p.ingredientA;
    pairingsB.set(otherId, p);
  }

  // Find ingredients that pair with BOTH
  const bridges: { ingredient: Ingredient; scoreA: number; scoreB: number; combined: number }[] = [];
  for (const [id, pA] of pairingsA) {
    const pB = pairingsB.get(id);
    if (pB && id !== ingB.id) {
      const other = ingredientMap.get(id);
      if (other) {
        bridges.push({
          ingredient: other,
          scoreA: pA.overlapScore,
          scoreB: pB.overlapScore,
          combined: pA.overlapScore + pB.overlapScore,
        });
      }
    }
  }

  bridges.sort((a, b) => b.combined - a.combined);

  return {
    type: 'bridge',
    title: `Bridges between ${ingA.name} & ${ingB.name}`,
    description: bridges.length > 0
      ? `Found ${bridges.length} ingredients that connect ${ingA.name} and ${ingB.name} through shared compounds.`
      : `No bridge ingredients found between ${ingA.name} and ${ingB.name}.`,
    ingredients: bridges.slice(0, 8).map((b) => ({
      ingredient: b.ingredient,
      score: Math.round(b.combined * 50),
      detail: `Pairs with both`,
    })),
  };
}

function buildCompareResult(
  ingA: Ingredient,
  ingB: Ingredient,
  pairingIndex: Map<string, Pairing[]>,
  ingredientMap: Map<string, Ingredient>,
): QueryResult {
  const pairingsA = new Set<string>();
  for (const p of pairingIndex.get(ingA.id) || []) {
    pairingsA.add(p.ingredientA === ingA.id ? p.ingredientB : p.ingredientA);
  }
  const pairingsB = new Set<string>();
  for (const p of pairingIndex.get(ingB.id) || []) {
    pairingsB.add(p.ingredientA === ingB.id ? p.ingredientB : p.ingredientA);
  }

  // Shared pairings — ingredients that pair with both
  const shared: Ingredient[] = [];
  for (const id of pairingsA) {
    if (pairingsB.has(id)) {
      const ing = ingredientMap.get(id);
      if (ing) shared.push(ing);
    }
  }

  return {
    type: 'compare',
    title: `${ingA.name} vs ${ingB.name}`,
    description: `${ingA.name} has ${pairingsA.size} pairings, ${ingB.name} has ${pairingsB.size}. They share ${shared.length} common pairings.`,
    ingredients: shared.slice(0, 10).map((ing) => ({
      ingredient: ing,
      detail: 'Pairs with both',
    })),
  };
}

// ── Suggested queries ──

const SUGGESTIONS = [
  'What goes well with lemon?',
  'Bridge chocolate and cheese',
  'Tomato pairings',
  'What pairs with garlic?',
  'Compare apple and cinnamon',
];

// ── Select Card ──

function IngredientSelectCard({
  ingredient,
  onSelect,
}: {
  ingredient: Ingredient;
  onSelect: () => void;
}) {
  const [imgError, setImgError] = useState(false);
  const fg = getFoodGroup(ingredient.category);
  const color = groupColor(fg.groupId);
  const imageUrl = getIngredientImageUrl(ingredient.name);

  return (
    <button
      onClick={onSelect}
      className="w-full flex items-center gap-3 p-3 rounded-xl bg-[var(--hover-bg)] border border-[var(--border)] hover:border-[var(--fg-muted)] transition-colors text-left group"
    >
      <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-[var(--border-light)]">
        {!imgError ? (
          <img
            src={imageUrl}
            alt={ingredient.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-base font-bold bg-[#f3f4f6]"
            style={{ color }}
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
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
          <span className="text-[10px] text-[var(--fg-dim)] truncate">{fg.groupName}</span>
        </div>
      </div>

      <div className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--fg)] text-white text-[11px] font-semibold group-hover:bg-[#111] transition-colors">
        <ArrowRight size={12} />
        Select
      </div>
    </button>
  );
}

// ── Component ──

interface Props {
  panelOpen: boolean;
}

export function SearchBar({ panelOpen }: Props) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(true);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const ingredients = useFlavorStore((s) => s.ingredients);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const pairingIndex = useFlavorStore((s) => s.pairingIndex);
  const selectedIngredients = useFlavorStore((s) => s.selectedIngredients);
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);
  const clearSelection = useFlavorStore((s) => s.clearSelection);

  // Auto-focus on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 800);
    return () => clearTimeout(timer);
  }, []);

  // Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuery('');
        setFocused(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Smart query result
  const aiResult = useMemo(() => {
    return processQuery(query, ingredients, pairingIndex, ingredientMap);
  }, [query, ingredients, pairingIndex, ingredientMap]);

  // Fallback ingredient search
  const searchResults = useMemo(() => {
    if (query.length < 1 || aiResult) return [];
    return ingredients
      .filter((i) => fuzzyMatch(query, i.name))
      .sort((a, b) => matchScore(query, b.name) - matchScore(query, a.name))
      .slice(0, 8);
  }, [query, ingredients, aiResult]);

  const hasResults = aiResult || searchResults.length > 0;
  const showDropdown = focused && (hasResults || (query.length === 0));

  const handleSelect = useCallback((ingredient: Ingredient) => {
    selectIngredient(ingredient.id);
    setQuery('');
    inputRef.current?.blur();
    setFocused(false);
  }, [selectIngredient]);

  const handleSuggestion = useCallback((suggestion: string) => {
    setQuery(suggestion);
    inputRef.current?.focus();
  }, []);

  const handleClose = () => {
    setQuery('');
    setExpanded(false);
    setFocused(false);
  };

  return (
    <div
      className="fixed top-5 z-50 transition-all duration-300 ease-out"
      style={{ right: panelOpen ? 'calc(400px + 1.25rem)' : '1.25rem' }}
    >
      {!expanded ? (
        <button
          onClick={() => { setExpanded(true); setTimeout(() => inputRef.current?.focus(), 100); }}
          className="w-11 h-11 rounded-full flex items-center justify-center
                     bg-white/70 backdrop-blur-md border border-[var(--border)]
                     text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-muted)]
                     shadow-sm transition-colors"
        >
          <Search size={18} />
        </button>
      ) : (
        <div className="relative w-[380px]">
          {/* Input bar */}
          <div
            className={`relative flex items-center rounded-2xl shadow-md transition-all duration-200 ${
              focused
                ? 'bg-white ring-2 ring-blue-400/50 shadow-blue-100/50 shadow-lg'
                : 'bg-white/80 backdrop-blur-md border border-[var(--border)]'
            }`}
          >
            <div className="ml-3.5 shrink-0">
              {focused ? (
                <Sparkles size={16} className="text-blue-500" />
              ) : (
                <Search size={16} className="text-[var(--fg-dim)]" />
              )}
            </div>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              placeholder={focused ? 'Ask "what goes well with lemon?"' : 'Search ingredients or ask a question...'}
              className="flex-1 bg-transparent px-3 py-3 text-[13px] text-[var(--fg)]
                         placeholder-[var(--fg-dim)] outline-none! ring-0! border-none!"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="mr-1 p-1.5 rounded-full text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
              >
                <X size={14} />
              </button>
            )}
            <button
              onClick={handleClose}
              className="mr-2.5 shrink-0 text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors text-[11px] font-medium"
            >
              esc
            </button>
          </div>

          {/* Dropdown */}
          {showDropdown && (
            <div className="absolute z-50 w-full mt-2 bg-white rounded-2xl shadow-xl border border-[var(--border-light)] overflow-hidden">
              {/* No query — show suggestions */}
              {query.length === 0 && (
                <div className="p-3">
                  <p className="text-[11px] font-medium text-[var(--fg-dim)] uppercase tracking-wider mb-2 px-1">Try asking</p>
                  <div className="space-y-1">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => handleSuggestion(s)}
                        className="w-full text-left px-3 py-2 rounded-lg text-[13px] text-[var(--fg-muted)]
                                   hover:bg-[var(--hover-bg)] hover:text-[var(--fg)] transition-colors
                                   flex items-center gap-2"
                      >
                        <Sparkles size={12} className="text-blue-400 shrink-0" />
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* AI result */}
              {aiResult && (
                <div className="p-3">
                  {/* Select card at top */}
                  {aiResult.sourceIngredient && (
                    <div className="mb-3">
                      <IngredientSelectCard
                        ingredient={aiResult.sourceIngredient}
                        onSelect={() => handleSelect(aiResult.sourceIngredient!)}
                      />
                    </div>
                  )}

                  {/* Best pairings section */}
                  {aiResult.ingredients.length > 0 && (
                    <>
                      <div className="flex items-center gap-2 mb-2 px-1">
                        <Sparkles size={12} className="text-blue-500" />
                        <p className="text-[12px] font-semibold text-[var(--fg)]">{aiResult.title}</p>
                      </div>
                      <p className="text-[11px] text-[var(--fg-muted)] mb-2.5 px-1 leading-relaxed">{aiResult.description}</p>

                      <div className="space-y-0.5 max-h-[280px] overflow-y-auto hide-scrollbar">
                        {aiResult.ingredients.map(({ ingredient, score, detail }) => {
                          const fg = getFoodGroup(ingredient.category);
                          const color = groupColor(fg.groupId);
                          return (
                            <button
                              key={ingredient.id}
                              onClick={() => handleSelect(ingredient)}
                              className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--hover-bg)] transition-colors flex items-center gap-3"
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: color }}
                              />
                              <span className="flex-1 min-w-0">
                                <span className="text-[13px] text-[var(--fg)] font-medium">{ingredient.name}</span>
                                {detail && (
                                  <span className="text-[11px] text-[var(--fg-dim)] ml-2">{detail}</span>
                                )}
                              </span>
                              {score !== undefined && (
                                <span className="text-[11px] font-mono text-[var(--fg-dim)] tabular-nums shrink-0">
                                  {score}%
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Regular ingredient search results */}
              {!aiResult && searchResults.length > 0 && (
                <div className="p-3">
                  {/* Top match as select card */}
                  <div className="mb-2">
                    <IngredientSelectCard
                      ingredient={searchResults[0]}
                      onSelect={() => handleSelect(searchResults[0])}
                    />
                  </div>

                  {/* Remaining results */}
                  {searchResults.length > 1 && (
                    <div className="space-y-0.5">
                      {searchResults.slice(1).map((ingr) => {
                        const fg = getFoodGroup(ingr.category);
                        const color = groupColor(fg.groupId);
                        return (
                          <button
                            key={ingr.id}
                            onClick={() => handleSelect(ingr)}
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--hover-bg)] flex items-center gap-3 transition-colors"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <span className={`flex-1 text-[13px] ${selectedIngredients.has(ingr.id) ? 'text-[var(--fg)] font-medium' : 'text-[var(--fg-muted)]'}`}>
                              {ingr.name}
                            </span>
                            <span className="text-[var(--fg-dim)] text-[11px]">{fg.groupName}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Click outside to close dropdown */}
          {showDropdown && (
            <div
              className="fixed inset-0 z-[-1]"
              onClick={() => setFocused(false)}
            />
          )}
        </div>
      )}
    </div>
  );
}
