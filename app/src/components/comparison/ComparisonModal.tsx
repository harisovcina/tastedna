import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as d3 from 'd3';
import gsap from 'gsap';
import {
  X, Blend, Contrast, GitBranch,
  ZoomIn, ZoomOut, Maximize2,
  ChefHat, ArrowLeft, Sparkles, AlertCircle, Plus, Search,
  FlaskConical, Lock, Zap, BarChart3, BookOpen,
} from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { findByIngredients } from '../../services/spoonacular';
import { RecipeCard } from '../recipes/RecipeCard';
import type { Ingredient, Pairing } from '../../types/flavor';
import type { RecipeByIngredient } from '../../services/spoonacular';

// ── Types ──

interface NodeData {
  ingredient: Ingredient;
  x: number;
  y: number;
  color: string;
  imageUrl: string;
}

interface EdgeData {
  key: string;
  fromId: string;
  toId: string;
  pairing: Pairing | null;
  overlapScore: number;
  sharedCount: number;
  type: 'harmony' | 'contrast' | 'bridge' | 'none';
  isClassic: boolean;
  color: string;
  dash: string;
  typeLabel: string;
}

// ── Constants ──

const TYPE_STYLES = {
  harmony: { color: '#e07a5f', dash: '', label: 'Harmony' },
  contrast: { color: '#264653', dash: '8,4', label: 'Contrast' },
  bridge: { color: '#81b29a', dash: '4,4', label: 'Bridge' },
  none: { color: '#d1d5db', dash: '2,4', label: 'No data' },
} as const;

const NODE_RADIUS = 28;

// ── Helpers ──

function classifyPairing(score: number): 'harmony' | 'contrast' | 'bridge' {
  if (score >= 0.3) return 'harmony';
  if (score < 0.15) return 'contrast';
  return 'bridge';
}

function curvedEdge(x1: number, y1: number, x2: number, y2: number, offset: number) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const cpx = mx + (-dy / len) * offset;
  const cpy = my + (dx / len) * offset;
  return {
    path: `M${x1},${y1} Q${cpx},${cpy} ${x2},${y2}`,
    labelX: 0.25 * x1 + 0.5 * cpx + 0.25 * x2,
    labelY: 0.25 * y1 + 0.5 * cpy + 0.25 * y2,
  };
}

/** Fuzzy match a recipe ingredient name against our database */
function findIngredientByName(name: string, all: Ingredient[]): Ingredient | undefined {
  const norm = name.toLowerCase().trim();
  // Exact match
  let match = all.find((i) => i.name.toLowerCase() === norm);
  if (match) return match;
  // Our name contains the search term
  match = all.find((i) => i.name.toLowerCase().includes(norm));
  if (match) return match;
  // The search term contains our name
  match = all.find((i) => norm.includes(i.name.toLowerCase()));
  return match;
}

// ── Component ──

interface Props {
  onClose: () => void;
}

export function ComparisonModal({ onClose }: Props) {
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const pairingIndex = useFlavorStore((s) => s.pairingIndex);
  const allIngredients = useFlavorStore((s) => s.ingredients);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const removeFromComparison = useFlavorStore((s) => s.removeFromComparison);
  const isPro = useFlavorStore((s) => s.isPro);

  // ── Refs ──

  const overlayRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown>>();
  const transformRef = useRef(d3.zoomIdentity);
  const recipeScrollRef = useRef<HTMLDivElement>(null);

  // ── Search state ──

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchWrapperRef = useRef<HTMLDivElement>(null);

  // ── Graph state ──

  const [graphSize, setGraphSize] = useState({ width: 500, height: 500 });
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(100);

  // ── Recipe state ──

  const [recipeIngredients, setRecipeIngredients] = useState<string[]>(() => {
    const names: string[] = [];
    for (const id of comparisonSet) {
      const ing = ingredientMap.get(id);
      if (ing) names.push(ing.name);
    }
    return names;
  });
  const [recipes, setRecipes] = useState<RecipeByIngredient[]>([]);
  const [recipeLoading, setRecipeLoading] = useState(true);
  const [recipeError, setRecipeError] = useState<string | null>(null);
  const [recipeSuggestions, setRecipeSuggestions] = useState<string[]>([]);
  const [recipeHistory, setRecipeHistory] = useState<string[][]>([]);

  // ── Derived data ──

  const ingredients = useMemo(() => {
    const list: Ingredient[] = [];
    for (const id of comparisonSet) {
      const ing = ingredientMap.get(id);
      if (ing) list.push(ing);
    }
    return list;
  }, [comparisonSet, ingredientMap]);

  // Names in the comparison set (graph) — lowercased for lookup
  const comparisonNames = useMemo(
    () => new Set(ingredients.map((i) => i.name.toLowerCase())),
    [ingredients],
  );

  // Recipe-only explored names (not in the comparison/graph set)
  const recipeOnlyNames = useMemo(
    () => recipeIngredients.filter((n) => !comparisonNames.has(n.toLowerCase())),
    [recipeIngredients, comparisonNames],
  );

  // ── Search logic ──

  const searchResults = useMemo(() => {
    if (searchQuery.length < 1) return [];
    const q = searchQuery.toLowerCase();
    return allIngredients
      .filter((i) => {
        if (comparisonSet.has(i.id)) return false;
        const n = i.name.toLowerCase();
        if (n.includes(q)) return true;
        let qi = 0;
        for (let ni = 0; ni < n.length && qi < q.length; ni++) {
          if (n[ni] === q[qi]) qi++;
        }
        return qi === q.length;
      })
      .sort((a, b) => {
        const an = a.name.toLowerCase();
        const bn = b.name.toLowerCase();
        const aScore = an === q ? 100 : an.startsWith(q) ? 90 : an.includes(q) ? 80 : 50;
        const bScore = bn === q ? 100 : bn.startsWith(q) ? 90 : bn.includes(q) ? 80 : 50;
        return bScore - aScore;
      })
      .slice(0, 6);
  }, [searchQuery, allIngredients, comparisonSet]);

  const handleSearchAdd = useCallback((ing: Ingredient) => {
    addToComparison(ing.id);
    if (!recipeIngredients.some((s) => s.toLowerCase() === ing.name.toLowerCase())) {
      setRecipeHistory((h) => [...h, recipeIngredients]);
      setRecipeIngredients((prev) => [...prev, ing.name]);
    }
    setSearchQuery('');
    setSearchFocused(false);
  }, [addToComparison, recipeIngredients]);

  // Close search dropdown on click outside
  useEffect(() => {
    if (!searchFocused) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    return () => window.removeEventListener('pointerdown', handlePointerDown, true);
  }, [searchFocused]);

  // ── Callbacks ──

  const handleClose = useCallback(() => {
    if (!overlayRef.current || !modalRef.current) { onClose(); return; }
    gsap.to(modalRef.current, { scale: 0.94, opacity: 0, y: 20, duration: 0.2, ease: 'power2.in' });
    gsap.to(overlayRef.current, { opacity: 0, duration: 0.25, ease: 'power2.in', onComplete: onClose });
  }, [onClose]);

  const exploreIngredient = useCallback((name: string) => {
    const norm = name.toLowerCase().trim();
    if (recipeIngredients.some((s) => s.toLowerCase() === norm)) return;
    setRecipeHistory((h) => [...h, recipeIngredients]);
    setRecipeIngredients((prev) => [...prev, name]);
    recipeScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

    // Also add to graph if we can match in our database
    const match = findIngredientByName(name, allIngredients);
    if (match) addToComparison(match.id);
  }, [recipeIngredients, allIngredients, addToComparison]);

  const removeIngredient = useCallback((name: string, id?: string) => {
    // Remove from recipe search
    setRecipeIngredients((prev) => {
      const next = prev.filter((s) => s.toLowerCase() !== name.toLowerCase());
      return next.length > 0 ? next : prev;
    });
    // Remove from comparison set if it's there
    if (id) removeFromComparison(id);
  }, [removeFromComparison]);

  const goBackRecipes = useCallback(() => {
    const prev = recipeHistory[recipeHistory.length - 1];
    if (prev) {
      setRecipeIngredients(prev);
      setRecipeHistory((h) => h.slice(0, -1));
    }
  }, [recipeHistory]);

  // ── Node layout ──

  const nodes: NodeData[] = useMemo(() => {
    const { width, height } = graphSize;
    const cx = width / 2;
    const cy = height / 2;
    const n = ingredients.length;
    if (n === 0) return [];

    const layoutRadius = Math.min(width, height) / 2 - NODE_RADIUS - 60;

    if (n === 1) {
      return [{
        ingredient: ingredients[0], x: cx, y: cy,
        color: groupColor(getFoodGroup(ingredients[0].category).groupId),
        imageUrl: getIngredientImageUrl(ingredients[0].name),
      }];
    }

    if (n === 2) {
      const spread = Math.min(layoutRadius * 1.1, width * 0.3);
      return ingredients.map((ing, i) => ({
        ingredient: ing,
        x: cx + (i === 0 ? -spread : spread),
        y: cy,
        color: groupColor(getFoodGroup(ing.category).groupId),
        imageUrl: getIngredientImageUrl(ing.name),
      }));
    }

    return ingredients.map((ing, i) => {
      const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
      return {
        ingredient: ing,
        x: cx + layoutRadius * Math.cos(angle),
        y: cy + layoutRadius * Math.sin(angle),
        color: groupColor(getFoodGroup(ing.category).groupId),
        imageUrl: getIngredientImageUrl(ing.name),
      };
    });
  }, [ingredients, graphSize]);

  const nodeMap = useMemo(() => {
    const m = new Map<string, NodeData>();
    for (const n of nodes) m.set(n.ingredient.id, n);
    return m;
  }, [nodes]);

  // ── Edges ──

  const edges: EdgeData[] = useMemo(() => {
    const result: EdgeData[] = [];
    for (let i = 0; i < ingredients.length; i++) {
      for (let j = i + 1; j < ingredients.length; j++) {
        const a = ingredients[i];
        const b = ingredients[j];
        const pairingsOfA = pairingIndex.get(a.id) || [];
        const pairing = pairingsOfA.find(
          (p) =>
            (p.ingredientA === a.id && p.ingredientB === b.id) ||
            (p.ingredientA === b.id && p.ingredientB === a.id),
        ) ?? null;

        if (pairing) {
          const type = classifyPairing(pairing.overlapScore);
          const style = TYPE_STYLES[type];
          result.push({
            key: `${a.id}-${b.id}`, fromId: a.id, toId: b.id, pairing,
            overlapScore: pairing.overlapScore,
            sharedCount: pairing.sharedCompounds.length,
            type, isClassic: (pairing.traditionalScore ?? 0) >= 0.7,
            color: style.color, dash: style.dash, typeLabel: style.label,
          });
        } else {
          result.push({
            key: `${a.id}-${b.id}`, fromId: a.id, toId: b.id, pairing: null,
            overlapScore: 0, sharedCount: 0, type: 'none', isClassic: false,
            color: TYPE_STYLES.none.color, dash: TYPE_STYLES.none.dash, typeLabel: TYPE_STYLES.none.label,
          });
        }
      }
    }
    return result;
  }, [ingredients, pairingIndex]);

  // ── Stats for header ──

  const pairingCount = edges.filter((e) => e.type !== 'none').length;

  // ── Effects ──

  useEffect(() => {
    if (!overlayRef.current || !modalRef.current) return;
    gsap.fromTo(overlayRef.current, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power2.out' });
    gsap.fromTo(modalRef.current,
      { scale: 0.9, opacity: 0, y: 30 },
      { scale: 1, opacity: 1, y: 0, duration: 0.5, ease: 'back.out(1.3)', delay: 0.05 },
    );
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handleClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose]);

  useEffect(() => {
    const el = graphRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setGraphSize({ width, height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // D3 Zoom
  const canGraph = ingredients.length >= 2;

  useEffect(() => {
    if (!canGraph) return;
    const svg = svgRef.current;
    if (!svg) return;
    const sel = d3.select(svg);
    const g = sel.select<SVGGElement>('g.zoom-layer');

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 6])
      .filter((event) => event.type !== 'dblclick')
      .on('zoom', (event) => {
        transformRef.current = event.transform;
        g.attr('transform', event.transform.toString());
        setZoomLevel(Math.round(event.transform.k * 100));
      });

    sel.call(zoom);
    sel.on('dblclick.zoom', () => {
      sel.transition().duration(400).call(zoom.transform, d3.zoomIdentity);
    });
    zoomRef.current = zoom;

    return () => { sel.on('.zoom', null); zoomRef.current = undefined; };
  }, [canGraph]);

  // Fetch recipes
  useEffect(() => {
    if (recipeIngredients.length === 0) return;
    let cancelled = false;
    async function load() {
      setRecipeLoading(true);
      setRecipeError(null);
      try {
        const results = await findByIngredients(recipeIngredients, 12);
        if (cancelled) return;
        setRecipes(results);
        const freq = new Map<string, number>();
        for (const r of results) {
          for (const ing of r.missedIngredients) {
            const n = ing.name.toLowerCase();
            if (!recipeIngredients.some((s) => s.toLowerCase() === n)) {
              freq.set(n, (freq.get(n) || 0) + 1);
            }
          }
        }
        setRecipeSuggestions(
          [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n]) => n),
        );
      } catch (e) {
        if (!cancelled) setRecipeError(e instanceof Error ? e.message : 'Failed to fetch recipes');
      } finally {
        if (!cancelled) setRecipeLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [recipeIngredients]);

  // Stagger recipe cards
  useEffect(() => {
    if (recipeLoading || !recipeScrollRef.current) return;
    const cards = recipeScrollRef.current.querySelectorAll('.recipe-card');
    if (cards.length === 0) return;
    gsap.fromTo(cards,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out', stagger: 0.04 },
    );
  }, [recipeLoading, recipes]);

  // ── Zoom handlers ──

  const handleZoomIn = useCallback(() => {
    const svg = svgRef.current; const zoom = zoomRef.current;
    if (!svg || !zoom) return;
    d3.select(svg).transition().duration(300).call(zoom.scaleBy, 1.4);
  }, []);
  const handleZoomOut = useCallback(() => {
    const svg = svgRef.current; const zoom = zoomRef.current;
    if (!svg || !zoom) return;
    d3.select(svg).transition().duration(300).call(zoom.scaleBy, 1 / 1.4);
  }, []);
  const handleZoomReset = useCallback(() => {
    const svg = svgRef.current; const zoom = zoomRef.current;
    if (!svg || !zoom) return;
    d3.select(svg).transition().duration(400).call(zoom.transform, d3.zoomIdentity);
  }, []);

  // ── Hover logic ──

  const connectedToHovered = useMemo(() => {
    if (!hoveredNode) return null;
    const set = new Set<string>([hoveredNode]);
    for (const e of edges) {
      if (e.type === 'none') continue;
      if (e.fromId === hoveredNode) set.add(e.toId);
      if (e.toId === hoveredNode) set.add(e.fromId);
    }
    return set;
  }, [hoveredNode, edges]);

  function nodeOpacity(id: string) {
    if (!connectedToHovered) return 1;
    return connectedToHovered.has(id) ? 1 : 0.2;
  }
  function edgeOpacity(e: EdgeData) {
    if (!connectedToHovered) return 1;
    if (e.fromId === hoveredNode || e.toId === hoveredNode) return 1;
    return 0.08;
  }

  // ── Tooltip ──

  const tooltipEdge = edges.find((e) => e.key === hoveredEdge) ?? null;
  const tooltipPos = useMemo(() => {
    if (!tooltipEdge) return null;
    const fromNode = nodeMap.get(tooltipEdge.fromId);
    const toNode = nodeMap.get(tooltipEdge.toId);
    if (!fromNode || !toNode) return null;
    const dist = Math.sqrt((toNode.x - fromNode.x) ** 2 + (toNode.y - fromNode.y) ** 2);
    const offset = Math.min(40, dist * 0.12);
    const { labelX, labelY } = curvedEdge(fromNode.x, fromNode.y, toNode.x, toNode.y, offset);
    const t = transformRef.current;
    return { x: t.applyX(labelX), y: t.applyY(labelY) };
  }, [tooltipEdge, nodeMap, zoomLevel]);

  // ── Render ──

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Flavor Lab"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div
        ref={modalRef}
        className="relative bg-[var(--bg-panel)] rounded-2xl flex flex-col overflow-hidden"
        style={{ boxShadow: '0 30px 70px -15px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.06)', width: '80vw', height: '80vh' }}
      >
        {/* Accent bar */}
        <div className="h-[3px] shrink-0" style={{ background: 'linear-gradient(90deg, #e07a5f 0%, #81b29a 50%, #264653 100%)' }} />

        {/* ── Unified Header ── */}
        <div className="px-5 sm:px-6 pt-4 pb-3.5 shrink-0 border-b border-[var(--border-light)]">
          <button
            onClick={handleClose}
            aria-label="Close Flavor Lab"
            className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors z-10"
          >
            <X size={16} />
          </button>

          <div className="flex items-baseline gap-3 mb-2">
            <h2 className="text-[15px] font-bold text-[var(--fg)] leading-tight">
              Flavor Lab
            </h2>
            <span className="text-[10px] text-[var(--fg-dim)] font-mono tabular-nums">
              {ingredients.length + recipeOnlyNames.length} ingredient{ingredients.length + recipeOnlyNames.length !== 1 ? 's' : ''}
              {pairingCount > 0 && <> · {pairingCount} pairing{pairingCount !== 1 ? 's' : ''}</>}
              {!recipeLoading && recipes.length > 0 && <> · {recipes.length} recipe{recipes.length !== 1 ? 's' : ''}</>}
            </span>
          </div>

          {/* Unified ingredient pills */}
          <div className="flex flex-wrap gap-1.5">
            {/* Graph ingredients — colored by food group */}
            {ingredients.map((ing) => {
              const color = groupColor(getFoodGroup(ing.category).groupId);
              return (
                <span
                  key={ing.id}
                  className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full text-[11px] font-semibold border transition-colors"
                  style={{ backgroundColor: `${color}12`, borderColor: `${color}30`, color }}
                >
                  <span
                    className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                    style={{ backgroundColor: color }}
                  >
                    {ing.name[0]?.toUpperCase()}
                  </span>
                  {ing.name}
                  <button
                    onClick={() => removeIngredient(ing.name, ing.id)}
                    className="ml-0.5 w-3.5 h-3.5 flex items-center justify-center rounded-full hover:bg-black/10 transition-colors"
                  >
                    <X size={8} />
                  </button>
                </span>
              );
            })}

            {/* Recipe-only explored ingredients — amber style */}
            {recipeOnlyNames.map((name) => (
              <span
                key={name}
                className="inline-flex items-center gap-1 pl-1.5 pr-2 py-0.5 rounded-full text-[11px] font-semibold border border-amber-200/70 bg-amber-50/80 text-amber-700 transition-colors"
              >
                <Plus size={10} className="text-amber-400 shrink-0" />
                {name}
                <button
                  onClick={() => removeIngredient(name)}
                  className="ml-0.5 w-3.5 h-3.5 flex items-center justify-center rounded-full hover:bg-amber-200/60 transition-colors"
                >
                  <X size={8} />
                </button>
              </span>
            ))}

            {/* Inline search to add ingredients */}
            <div ref={searchWrapperRef} className="relative">
              <div
                className={`inline-flex items-center gap-1.5 rounded-full text-[11px] transition-all ${
                  searchFocused
                    ? 'bg-white border border-[var(--fg-dim)] shadow-sm'
                    : 'border border-dashed border-[var(--border)] hover:border-[var(--fg-dim)] cursor-pointer'
                }`}
                onClick={() => {
                  setSearchFocused(true);
                  setTimeout(() => searchInputRef.current?.focus(), 0);
                }}
              >
                <Search size={10} className={`shrink-0 ml-2.5 ${searchFocused ? 'text-[var(--fg-muted)]' : 'text-[var(--fg-dim)]'}`} />
                {searchFocused ? (
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') { setSearchFocused(false); setSearchQuery(''); }
                      if (e.key === 'Enter' && searchResults.length > 0) handleSearchAdd(searchResults[0]);
                    }}
                    placeholder="Add ingredient..."
                    className="bg-transparent py-1 pr-2.5 text-[11px] text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none! ring-0! border-none! w-[130px]"
                    autoFocus
                  />
                ) : (
                  <span className="py-1 pr-2.5 text-[var(--fg-dim)] font-medium">Add...</span>
                )}
              </div>

              {/* Search dropdown */}
              {searchFocused && searchResults.length > 0 && (
                <div
                  className="absolute top-full left-0 mt-1.5 w-[220px] bg-white rounded-xl shadow-lg border border-[var(--border-light)] overflow-hidden z-50"
                >
                  {searchResults.map((ing) => {
                    const c = groupColor(getFoodGroup(ing.category).groupId);
                    return (
                      <button
                        key={ing.id}
                        onClick={() => handleSearchAdd(ing)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--hover-bg)] transition-colors"
                      >
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                          style={{ backgroundColor: c }}
                        >
                          {ing.name[0]?.toUpperCase()}
                        </span>
                        <span className="flex-1 min-w-0 truncate text-[12px] font-medium text-[var(--fg)]">
                          {ing.name}
                        </span>
                        <span className="text-[10px] text-[var(--fg-dim)] shrink-0">{getFoodGroup(ing.category).groupName}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Main content: Recipes LEFT + Graph RIGHT ── */}
        <div className="flex-1 flex min-h-0 relative">

          {/* ── Pro Paywall Overlay ── */}
          {!isPro && <div className="absolute inset-0 z-30 flex items-center justify-center" style={{ backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', background: 'rgba(255,255,255,0.65)' }}>
            <div className="max-w-[380px] w-full mx-4 text-center">
              {/* Icon */}
              <div className="mx-auto w-14 h-14 rounded-2xl flex items-center justify-center mb-5" style={{ background: 'linear-gradient(135deg, #92400e, #78350f)', boxShadow: '0 8px 24px rgba(120,53,15,0.25)' }}>
                <FlaskConical size={24} className="text-amber-200" />
              </div>

              <h3 className="text-[20px] font-bold text-[var(--fg)] leading-tight">
                Unlock Flavor Lab
              </h3>
              <p className="text-[13px] text-[var(--fg-muted)] mt-2 leading-relaxed max-w-[300px] mx-auto">
                See how your ingredients connect, discover recipes, and explore the flavor graph.
              </p>

              {/* Feature list */}
              <div className="mt-5 space-y-2.5 text-left max-w-[280px] mx-auto">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#fef3c7] flex items-center justify-center shrink-0">
                    <BarChart3 size={15} className="text-amber-800" />
                  </div>
                  <div>
                    <div className="text-[12px] font-semibold text-[var(--fg)]">Interactive pairing graph</div>
                    <div className="text-[11px] text-[var(--fg-muted)]">Visualize harmony, contrast & bridge connections</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#fef3c7] flex items-center justify-center shrink-0">
                    <ChefHat size={15} className="text-amber-800" />
                  </div>
                  <div>
                    <div className="text-[12px] font-semibold text-[var(--fg)]">Recipe discovery</div>
                    <div className="text-[11px] text-[var(--fg-muted)]">Find real recipes using your ingredients</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#fef3c7] flex items-center justify-center shrink-0">
                    <Sparkles size={15} className="text-amber-800" />
                  </div>
                  <div>
                    <div className="text-[12px] font-semibold text-[var(--fg)]">Smart suggestions</div>
                    <div className="text-[11px] text-[var(--fg-muted)]">AI-powered ingredient exploration</div>
                  </div>
                </div>
              </div>

              {/* CTA */}
              <button
                className="mt-6 w-full max-w-[280px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-[13px] font-bold transition-all hover:brightness-95 hover:shadow-lg active:scale-[0.97]"
                style={{ background: 'linear-gradient(135deg, #fde68a, #fbbf24)', color: '#78350f', boxShadow: '0 4px 16px rgba(251,191,36,0.35)' }}
              >
                <Zap size={15} />
                Upgrade to Pro
              </button>
              <p className="mt-2.5 text-[11px] text-[var(--fg-muted)]">
                Start exploring unlimited flavor combinations
              </p>
            </div>
          </div>}

          {/* ── Left: Recipes ── */}
          <div className="w-[38%] min-w-[300px] border-r border-[var(--border-light)] flex flex-col">
            {/* Recipe sub-header */}
            <div className="px-4 pt-3 pb-2.5 shrink-0 flex items-center gap-2.5">
              {recipeHistory.length > 0 && (
                <button
                  onClick={goBackRecipes}
                  className="w-7 h-7 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors shrink-0"
                  title="Back to previous search"
                >
                  <ArrowLeft size={13} />
                </button>
              )}
              <ChefHat size={15} className="text-[var(--fg-dim)] shrink-0" />
              <span className="text-[11px] font-semibold text-[var(--fg-muted)] uppercase tracking-wider">
                Recipes
              </span>
              {recipeHistory.length > 0 && (
                <span className="text-[9px] text-[var(--fg-dim)] font-mono">
                  step {recipeHistory.length + 1}
                </span>
              )}
            </div>

            {/* Recipe results */}
            <div ref={recipeScrollRef} className="flex-1 overflow-y-auto px-4 pb-3 hide-scrollbar">
              {recipeLoading && (
                <div className="py-16 text-center">
                  <div className="inline-block w-5 h-5 border-2 border-emerald-200 border-t-emerald-500 rounded-full animate-spin" />
                  <p className="mt-2.5 text-[11px] text-[var(--fg-dim)] font-medium">Searching recipes...</p>
                </div>
              )}

              {recipeError && (
                <div className="py-12 text-center">
                  <AlertCircle size={20} className="mx-auto text-[var(--fg-dim)] mb-2" />
                  <p className="text-xs text-[var(--fg-muted)]">{recipeError}</p>
                </div>
              )}

              {!recipeLoading && !recipeError && recipes.length === 0 && (
                <div className="py-12 text-center">
                  <div className="text-2xl mb-2 opacity-40">🍽</div>
                  <p className="text-xs font-medium text-[var(--fg-muted)]">No recipes found</p>
                  <p className="text-[10px] text-[var(--fg-dim)] mt-1">Try different ingredients</p>
                </div>
              )}

              {!recipeLoading && !recipeError && (
                <div className="space-y-1.5">
                  {recipes.map((r) => (
                    <div key={r.id} className="recipe-card">
                      <RecipeCard recipe={r} onExploreIngredient={exploreIngredient} />
                    </div>
                  ))}
                </div>
              )}

              {/* Explore more suggestions */}
              {!recipeLoading && !recipeError && recipeSuggestions.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[var(--border-light)]">
                  <div className="flex items-center gap-1.5 mb-2">
                    <Sparkles size={10} className="text-amber-500" />
                    <span className="text-[9px] font-bold tracking-wider text-[var(--fg-dim)] uppercase">
                      Explore more
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {recipeSuggestions.map((name) => (
                      <button
                        key={name}
                        onClick={() => exploreIngredient(name)}
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200/60 hover:bg-amber-100 hover:border-amber-300 transition-colors"
                      >
                        + {name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Recipe footer */}
            {!recipeLoading && recipes.length > 0 && (
              <div className="px-4 py-2 border-t border-[var(--border-light)] shrink-0 flex items-center justify-between">
                <span className="text-[9px] text-[var(--fg-dim)] font-mono">Spoonacular</span>
                <span className="text-[9px] text-[var(--fg-dim)] font-mono tabular-nums">{recipes.length} results</span>
              </div>
            )}
          </div>

          {/* ── Right: Graph ── */}
          <div
            ref={graphRef}
            className="flex-1 relative overflow-hidden"
            style={{ backgroundImage: 'radial-gradient(circle, #d1d5db 1px, transparent 1px)', backgroundSize: '20px 20px' }}
          >
            {ingredients.length < 2 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8">
                <div className="w-12 h-12 rounded-xl bg-[var(--hover-bg)] flex items-center justify-center mb-3">
                  <GitBranch size={20} className="text-[var(--fg-dim)]" />
                </div>
                <p className="text-sm font-medium text-[var(--fg-muted)]">Pairing Graph</p>
                <p className="text-[11px] text-[var(--fg-dim)] mt-1 max-w-[220px]">
                  Add at least 2 ingredients to visualize how they pair together
                </p>
              </div>
            ) : (
              <>
                <svg
                  ref={svgRef}
                  width={graphSize.width}
                  height={graphSize.height}
                  className="absolute inset-0"
                  style={{ fontFamily: "'DM Mono', monospace", cursor: 'grab' }}
                >
                  <defs>
                    {nodes.map((node, i) => (
                      <pattern
                        key={i}
                        id={`cmp-img-${i}`}
                        patternUnits="objectBoundingBox"
                        width="1" height="1"
                      >
                        <image
                          href={node.imageUrl} x="0" y="0"
                          width={NODE_RADIUS * 2} height={NODE_RADIUS * 2}
                          preserveAspectRatio="xMidYMid slice"
                        />
                      </pattern>
                    ))}
                  </defs>

                  <g className="zoom-layer">
                    <g>
                      {edges.map((edge) => {
                        const fromNode = nodeMap.get(edge.fromId);
                        const toNode = nodeMap.get(edge.toId);
                        if (!fromNode || !toNode) return null;
                        const dist = Math.sqrt((toNode.x - fromNode.x) ** 2 + (toNode.y - fromNode.y) ** 2);
                        const offset = ingredients.length === 2 ? 40 : Math.min(40, dist * 0.12);
                        const { path, labelX, labelY } = curvedEdge(fromNode.x, fromNode.y, toNode.x, toNode.y, offset);
                        const thickness = edge.type === 'none' ? 1 : 1.5 + edge.overlapScore * 4;
                        const isHovered = hoveredEdge === edge.key;
                        const opacity = edgeOpacity(edge);

                        return (
                          <g key={edge.key} style={{ opacity, transition: 'opacity 0.2s' }}>
                            <path d={path} fill="none" stroke="transparent" strokeWidth={16}
                              style={{ cursor: 'pointer' }}
                              onMouseEnter={() => setHoveredEdge(edge.key)}
                              onMouseLeave={() => setHoveredEdge(null)}
                            />
                            <path d={path} fill="none" stroke={edge.color}
                              strokeWidth={isHovered ? thickness + 1 : thickness}
                              strokeDasharray={edge.dash || undefined}
                              strokeLinecap="round" style={{ transition: 'stroke-width 0.15s' }}
                            />
                            {edge.type !== 'none' && (
                              <g transform={`translate(${labelX},${labelY})`}>
                                <rect x={-24} y={-11} width={48} height={22} rx={11}
                                  fill="white" stroke={edge.color} strokeWidth={1.5}
                                  style={{ filter: isHovered ? 'drop-shadow(0 2px 6px rgba(0,0,0,0.15))' : 'none' }}
                                />
                                <text y={4} textAnchor="middle" fontSize={10} fontWeight={700} fill={edge.color}>
                                  {Math.round(edge.overlapScore * 100)}%
                                </text>
                              </g>
                            )}
                            {edge.isClassic && (
                              <g transform={`translate(${labelX + 28},${labelY - 6})`}>
                                <circle r={7} fill="#fbbf24" />
                                <text y={3.5} textAnchor="middle" fontSize={8} fill="white" fontWeight={700}>C</text>
                              </g>
                            )}
                          </g>
                        );
                      })}
                    </g>

                    <g>
                      {nodes.map((node, i) => {
                        const id = node.ingredient.id;
                        const opacity = nodeOpacity(id);
                        const isHovered = hoveredNode === id;

                        return (
                          <g key={id} transform={`translate(${node.x},${node.y})`}
                            style={{ opacity, transition: 'opacity 0.2s', cursor: 'pointer' }}
                            onMouseEnter={() => setHoveredNode(id)}
                            onMouseLeave={() => setHoveredNode(null)}
                          >
                            {isHovered && (
                              <circle r={NODE_RADIUS + 8} fill="none" stroke={node.color} strokeWidth={2} opacity={0.3} />
                            )}
                            <circle r={NODE_RADIUS + 3} fill={node.color} />
                            <circle r={NODE_RADIUS} fill="#f3f4f6" />
                            <text y={5} textAnchor="middle" fontSize={18} fontWeight={700} fill="#9ca3af"
                              style={{ pointerEvents: 'none' }}>
                              {node.ingredient.name[0]?.toUpperCase()}
                            </text>
                            <circle r={NODE_RADIUS} fill={`url(#cmp-img-${i})`} />
                            <text y={NODE_RADIUS + 18} textAnchor="middle" fontSize={12} fontWeight={600}
                              fill="var(--fg)" style={{ fontFamily: "'DM Sans', sans-serif" }}>
                              {node.ingredient.name}
                            </text>
                            <text y={NODE_RADIUS + 30} textAnchor="middle" fontSize={9}
                              fill="var(--fg-muted)" style={{ fontFamily: "'DM Mono', monospace" }}>
                              {node.ingredient.category}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  </g>
                </svg>

                {/* Zoom controls */}
                <div className="absolute top-3 right-3 flex flex-col gap-1 z-10">
                  <button onClick={handleZoomIn} aria-label="Zoom in" className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/80 backdrop-blur-sm border border-[var(--border-light)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-white transition-colors shadow-sm">
                    <ZoomIn size={13} />
                  </button>
                  <button onClick={handleZoomOut} aria-label="Zoom out" className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/80 backdrop-blur-sm border border-[var(--border-light)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-white transition-colors shadow-sm">
                    <ZoomOut size={13} />
                  </button>
                  <button onClick={handleZoomReset} aria-label="Reset zoom" className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/80 backdrop-blur-sm border border-[var(--border-light)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-white transition-colors shadow-sm">
                    <Maximize2 size={12} />
                  </button>
                  <span className="text-[9px] font-mono text-[var(--fg-dim)] text-center mt-0.5 tabular-nums">
                    {zoomLevel}%
                  </span>
                </div>

                {/* Legend */}
                <div className="absolute bottom-3 left-3 flex items-center gap-3 px-3 py-2 rounded-xl bg-white/70 backdrop-blur-sm border border-[var(--border-light)] z-20">
                  <span className="relative group inline-flex items-center gap-1 text-[9px] text-[var(--fg-muted)] cursor-default">
                    <Blend size={9} style={{ color: TYPE_STYLES.harmony.color }} />
                    <span className="w-3 h-[1.5px] rounded" style={{ backgroundColor: TYPE_STYLES.harmony.color }} />
                    Harmony
                    <span className="absolute bottom-full left-0 mb-2 px-2.5 py-1.5 rounded-lg bg-[var(--fg)] text-white text-[10px] font-medium leading-snug w-[180px] opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 shadow-lg">High compound overlap — these ingredients share many flavors</span>
                  </span>
                  <span className="relative group inline-flex items-center gap-1 text-[9px] text-[var(--fg-muted)] cursor-default">
                    <Contrast size={9} style={{ color: TYPE_STYLES.contrast.color }} />
                    <span className="w-3 border-t-[1.5px] border-dashed" style={{ borderColor: TYPE_STYLES.contrast.color }} />
                    Contrast
                    <span className="absolute bottom-full left-0 mb-2 px-2.5 py-1.5 rounded-lg bg-[var(--fg)] text-white text-[10px] font-medium leading-snug w-[180px] opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 shadow-lg">Low overlap — complementary flavors that create tension and depth</span>
                  </span>
                  <span className="relative group inline-flex items-center gap-1 text-[9px] text-[var(--fg-muted)] cursor-default">
                    <GitBranch size={9} style={{ color: TYPE_STYLES.bridge.color }} />
                    <span className="w-3 border-t-[1.5px] border-dotted" style={{ borderColor: TYPE_STYLES.bridge.color }} />
                    Bridge
                    <span className="absolute bottom-full left-0 mb-2 px-2.5 py-1.5 rounded-lg bg-[var(--fg)] text-white text-[10px] font-medium leading-snug w-[180px] opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 shadow-lg">Medium overlap — a linking ingredient that connects two flavor worlds</span>
                  </span>
                  <span className="relative group inline-flex items-center gap-1 text-[9px] text-[var(--fg-muted)] cursor-default">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 text-white text-[6px] font-bold flex items-center justify-center leading-none">C</span>
                    Classic
                    <span className="absolute bottom-full left-0 mb-2 px-2.5 py-1.5 rounded-lg bg-[var(--fg)] text-white text-[10px] font-medium leading-snug w-[180px] opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 shadow-lg">A culturally established pairing backed by tradition and cuisine data</span>
                  </span>
                </div>

                {/* Edge tooltip */}
                {hoveredEdge && tooltipEdge && tooltipEdge.type !== 'none' && tooltipPos && (
                  <div className="absolute pointer-events-none z-10"
                    style={{ left: tooltipPos.x, top: tooltipPos.y + 22, transform: 'translateX(-50%)' }}>
                    <div className="px-3.5 py-2.5 rounded-xl text-[11px] leading-relaxed border border-[var(--border)]"
                      style={{ background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(12px)', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}>
                      <div className="font-bold text-[var(--fg)] flex items-center gap-1.5 mb-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tooltipEdge.color }} />
                        {tooltipEdge.typeLabel} Pairing
                      </div>
                      <div className="text-[var(--fg-muted)] space-y-0.5">
                        <div>Overlap: <span className="font-semibold text-[var(--fg)]">{Math.round(tooltipEdge.overlapScore * 100)}%</span></div>
                        <div>Shared compounds: <span className="font-semibold text-[var(--fg)]">{tooltipEdge.sharedCount}</span></div>
                        {tooltipEdge.isClassic && (
                          <div className="text-amber-600 font-semibold">Classic pairing</div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
