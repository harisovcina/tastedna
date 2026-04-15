import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as d3 from 'd3';
import {
  X, Blend, Contrast, GitBranch,
  ZoomIn, ZoomOut, Maximize2,
  Sparkles, Plus, Search,
  FlaskConical,
  Star, ChevronDown,
  Save, FileDown, Lock, Pencil, Check, CheckCircle2, Trash2,
  MessageSquareText, FolderOpen, ArrowRight, Shuffle, Loader2,
} from 'lucide-react';
import { FlavorLabChat } from './FlavorLabChat';
import { generateBlueprintTitle } from '../../services/chatApi';
import { useBreakpoint } from '../../hooks/useBreakpoint';
import { useFlavorStore } from '../../store/flavorStore';
import { useBlueprintStore } from '../../store/blueprintStore';
import { useAuthStore } from '../../store/authStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { getIngredientImageUrl } from '../../utils/ingredientImage';
import { getTraditionalScore, isClassicPairing } from '../../utils/traditionalPairings';
import { exportBlueprintPdf } from '../../utils/exportPdf';
import type { Ingredient, Pairing } from '../../types/flavor';
import { toast } from '../../store/toastStore';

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
  classicScore: number;
  color: string;
  dash: string;
  typeLabel: string;
}

interface RemixSuggestion {
  id: string;
  ingredient: Ingredient;
  connections: number;
  avgOverlap: number;
  bestType: 'harmony' | 'contrast' | 'bridge';
  classicWith: string[];
  reason: string;
}

// ── Constants ──

const TYPE_STYLES = {
  harmony: { color: '#e07a5f', dash: '', label: 'Harmony' },
  contrast: { color: '#264653', dash: '8,4', label: 'Contrast' },
  bridge: { color: '#81b29a', dash: '4,4', label: 'Bridge' },
  none: { color: '#d1d5db', dash: '2,4', label: 'No data' },
} as const;

const NODE_RADIUS = 28;

const CLASSIC_STARTERS: [string, string][] = [
  ['tomato', 'basil'],
  ['chocolate', 'coffee'],
  ['strawberry', 'cream'],
  ['apple', 'cinnamon'],
  ['garlic', 'butter'],
  ['lemon', 'fish'],
];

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

// ── Component ──

interface Props {
  onClose: () => void;
}

export function ComparisonModal({ onClose }: Props) {
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const pairingLookup = useFlavorStore((s) => s.pairingLookup);
  const allIngredients = useFlavorStore((s) => s.ingredients);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const removeFromComparison = useFlavorStore((s) => s.removeFromComparison);
  const isLoggedIn = useAuthStore((s) => !!s.user);
  const setComparisonSet = useFlavorStore((s) => s.setComparisonSet);
  const saveBlueprintToStore = useBlueprintStore((s) => s.saveBlueprint);
  const blueprints = useBlueprintStore((s) => s.blueprints);
  const deleteBlueprint = useBlueprintStore((s) => s.deleteBlueprint);
  const bp = useBreakpoint();
  const isMobile = bp === 'mobile';

  // ── Refs ──

  const overlayRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown>>();
  const transformRef = useRef(d3.zoomIdentity);
  // ── State ──

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchWrapperRef = useRef<HTMLDivElement>(null);
  const remixWrapperRef = useRef<HTMLDivElement>(null);

  const [remixOpen, setRemixOpen] = useState(false);
  const [blueprintName, setBlueprintName] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  const [isExporting, setIsExporting] = useState(false);
  const [blueprintMenuOpen, setBlueprintMenuOpen] = useState(false);
  const [isGeneratingTitle, setIsGeneratingTitle] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const blueprintMenuRef = useRef<HTMLDivElement>(null);

  const [graphSize, setGraphSize] = useState({ width: 500, height: 500 });
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(100);

  // ── Derived: ingredients ──

  const ingredients = useMemo(() => {
    const list: Ingredient[] = [];
    for (const id of comparisonSet) {
      const ing = ingredientMap.get(id);
      if (ing) list.push(ing);
    }
    return list;
  }, [comparisonSet, ingredientMap]);

  // ── Classic starter pairs ──

  const classicStarterPairs = useMemo(() => {
    return CLASSIC_STARTERS
      .map(([nameA, nameB]) => {
        const a = allIngredients.find(i => i.name.toLowerCase() === nameA);
        const b = allIngredients.find(i => i.name.toLowerCase() === nameB);
        if (!a || !b) return null;
        return [a, b] as [Ingredient, Ingredient];
      })
      .filter(Boolean) as [Ingredient, Ingredient][];
  }, [allIngredients]);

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
    setSearchQuery('');
    setSearchFocused(false);
  }, [addToComparison]);

  // Close search/remix/blueprint dropdowns on click outside
  useEffect(() => {
    if (!searchFocused && !remixOpen && !blueprintMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (searchFocused && searchWrapperRef.current && !searchWrapperRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (remixOpen && remixWrapperRef.current && !remixWrapperRef.current.contains(e.target as Node)) {
        setRemixOpen(false);
      }
      if (blueprintMenuOpen && blueprintMenuRef.current && !blueprintMenuRef.current.contains(e.target as Node)) {
        setBlueprintMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    return () => window.removeEventListener('pointerdown', handlePointerDown, true);
  }, [searchFocused, remixOpen, blueprintMenuOpen]);

  // ── Callbacks ──

  const handleClose = useCallback(() => {
    if (!overlayRef.current || !modalRef.current) { onClose(); return; }
    overlayRef.current.style.opacity = '0';
    modalRef.current.style.opacity = '0';
    setTimeout(onClose, 200);
  }, [onClose]);

  const removeIngredient = useCallback((id: string) => {
    removeFromComparison(id);
  }, [removeFromComparison]);

  const handleGenerateTitle = useCallback(async () => {
    if (ingredients.length < 1 || isGeneratingTitle) return;
    setIsGeneratingTitle(true);
    try {
      const title = await generateBlueprintTitle(ingredients.map((i) => i.name));
      if (title) setBlueprintName(title);
    } finally {
      setIsGeneratingTitle(false);
    }
  }, [ingredients, isGeneratingTitle]);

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
        const pairingsOfA = pairingLookup.get(a.id) || [];
        const pairing = pairingsOfA.find(
          (p) =>
            (p.a === a.id && p.b === b.id) ||
            (p.a === b.id && p.b === a.id),
        ) ?? null;

        if (pairing) {
          const type = classifyPairing(pairing.s);
          const style = TYPE_STYLES[type];
          const classicScore = getTraditionalScore(a.name, b.name);
          result.push({
            key: `${a.id}-${b.id}`, fromId: a.id, toId: b.id, pairing: null,
            overlapScore: pairing.s,
            sharedCount: pairing.n,
            type, isClassic: (pairing.t ?? 0) >= 0.7,
            classicScore,
            color: style.color, dash: style.dash, typeLabel: style.label,
          });
        } else {
          result.push({
            key: `${a.id}-${b.id}`, fromId: a.id, toId: b.id, pairing: null,
            overlapScore: 0, sharedCount: 0, type: 'none', isClassic: false,
            classicScore: 0,
            color: TYPE_STYLES.none.color, dash: TYPE_STYLES.none.dash, typeLabel: TYPE_STYLES.none.label,
          });
        }
      }
    }
    return result;
  }, [ingredients, pairingLookup]);

  // ── Connection summary ──

  const connectionSummary = useMemo(() => {
    let harmony = 0, contrast = 0, bridge = 0, classic = 0;
    for (const e of edges) {
      if (e.type === 'harmony') harmony++;
      else if (e.type === 'contrast') contrast++;
      else if (e.type === 'bridge') bridge++;
      if (e.isClassic) classic++;
    }
    return { harmony, contrast, bridge, classic, total: edges.filter(e => e.type !== 'none').length };
  }, [edges]);

  const overallHarmony = useMemo(() => {
    const valid = edges.filter(e => e.type !== 'none');
    if (valid.length === 0) return 0;
    return valid.reduce((sum, e) => sum + e.overlapScore, 0) / valid.length;
  }, [edges]);

  // ── Remix suggestions ──

  const remixSuggestions = useMemo<RemixSuggestion[]>(() => {
    if (ingredients.length === 0) return [];

    const currentIds = new Set(ingredients.map(i => i.id));
    const candidates = new Map<string, {
      connections: number;
      totalOverlap: number;
      classicWith: string[];
      bestOverlap: number;
      bestType: 'harmony' | 'contrast' | 'bridge';
    }>();

    for (const ing of ingredients) {
      const pairs = pairingLookup.get(ing.id) || [];
      for (const p of pairs) {
        const otherId = p.a === ing.id ? p.b : p.a;
        if (currentIds.has(otherId)) continue;

        const other = ingredientMap.get(otherId);
        if (!other) continue;

        const entry = candidates.get(otherId) || {
          connections: 0, totalOverlap: 0, classicWith: [],
          bestOverlap: 0, bestType: 'contrast' as const,
        };

        entry.connections++;
        entry.totalOverlap += p.s;

        if (p.s > entry.bestOverlap) {
          entry.bestOverlap = p.s;
          entry.bestType = classifyPairing(p.s);
        }

        if (isClassicPairing(ing.name, other.name)) {
          entry.classicWith.push(ing.name);
        }

        candidates.set(otherId, entry);
      }
    }

    return [...candidates.entries()]
      .map(([id, data]) => {
        const ingredient = ingredientMap.get(id);
        if (!ingredient) return null;
        const avgOverlap = data.totalOverlap / data.connections;

        let reason: string;
        if (data.classicWith.length > 0) {
          reason = `Classic with ${data.classicWith.slice(0, 2).join(' & ')}`;
        } else if (data.connections >= ingredients.length && ingredients.length >= 2) {
          const verb = data.bestType === 'harmony' ? 'Harmonizes' : data.bestType === 'bridge' ? 'Bridges' : 'Contrasts';
          reason = `${verb} with all ${ingredients.length}`;
        } else {
          const verb = data.bestType === 'harmony' ? 'Harmonizes' : data.bestType === 'bridge' ? 'Bridges' : 'Contrasts';
          reason = `${verb} with ${data.connections}`;
        }

        return { id, ingredient, connections: data.connections, avgOverlap, bestType: data.bestType, classicWith: data.classicWith, reason } as RemixSuggestion;
      })
      .filter(Boolean as unknown as (v: RemixSuggestion | null) => v is RemixSuggestion)
      .sort((a, b) => {
        const classicDiff = b.classicWith.length - a.classicWith.length;
        if (classicDiff !== 0) return classicDiff;
        const connDiff = b.connections - a.connections;
        if (connDiff !== 0) return connDiff;
        return b.avgOverlap - a.avgOverlap;
      })
      .slice(0, 6);
  }, [ingredients, pairingLookup, ingredientMap]);

  // ── Remix shuffle — alternative suggestions pool ──

  const [remixSeed, setRemixSeed] = useState(0);

  /** Alternative suggestions: ingredients that pair with current set, excluding already-shown suggestions */
  const shuffledSuggestions = useMemo(() => {
    if (ingredients.length === 0) return [];

    const currentIds = new Set(ingredients.map((i) => i.id));
    const shownIds = new Set(remixSuggestions.map((s) => s.id));

    // Gather all candidates that connect to at least one current ingredient
    const candidates: { ingredient: Ingredient; score: number }[] = [];
    for (const ing of ingredients) {
      const pairs = pairingLookup.get(ing.id) || [];
      for (const p of pairs) {
        const otherId = p.a === ing.id ? p.b : p.a;
        if (currentIds.has(otherId) || shownIds.has(otherId)) continue;
        const other = ingredientMap.get(otherId);
        if (!other) continue;
        // Dedupe — keep highest score
        const existing = candidates.find((c) => c.ingredient.id === otherId);
        if (existing) {
          existing.score = Math.max(existing.score, p.s);
        } else {
          candidates.push({ ingredient: other, score: p.s });
        }
      }
    }

    // Deterministic shuffle based on seed
    const seeded = candidates.map((c, i) => ({
      ...c,
      sort: Math.sin((i + 1) * (remixSeed + 1) * 9301 + 49297) % 1,
    }));
    seeded.sort((a, b) => a.sort - b.sort);

    return seeded.slice(0, 6);
  }, [ingredients, remixSuggestions, pairingLookup, ingredientMap, remixSeed]);

  const handleRemixShuffle = useCallback(() => {
    setRemixSeed((s) => s + 1);
  }, []);

  // ── Stats ──

  const pairingCount = edges.filter((e) => e.type !== 'none').length;

  // ── Effects ──

  useEffect(() => {
    // Trigger fade-in on next frame so the CSS transition picks up
    requestAnimationFrame(() => {
      if (overlayRef.current) overlayRef.current.style.opacity = '1';
      if (modalRef.current) modalRef.current.style.opacity = '1';
    });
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

  // ── Tooltip position ──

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
  }, [tooltipEdge, nodeMap, zoomLevel]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Render ──

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Flavor Lab"
      className={`fixed inset-0 z-[100] flex items-center justify-center ${isMobile ? 'p-0' : 'p-4 sm:p-6'}`}
      style={{ backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', opacity: 0, transition: 'opacity 0.2s ease' }}
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div
        ref={modalRef}
        className={`relative bg-[var(--bg-panel)] flex flex-col ${isMobile ? 'rounded-none' : 'rounded-2xl'}`}
        style={{
          boxShadow: isMobile ? 'none' : '0 30px 70px -15px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.06)',
          width: isMobile ? '100vw' : '82vw',
          height: isMobile ? '100vh' : '82vh',
          maxWidth: isMobile ? undefined : '1400px',
          opacity: 0,
          transition: 'opacity 0.2s ease',
        }}
      >
        {/* ── Header / Blueprint ── */}
        <div className="px-5 sm:px-6 pt-4 pb-3.5 shrink-0 border-b border-[var(--border-light)]">
          {/* Top row: blueprint name + close */}
          <div className="flex items-center gap-3 mb-2 max-sm:flex-col max-sm:items-stretch max-sm:gap-2">
            {/* Title group — title + AI sparkles, stays on its own row on mobile */}
            <div className="flex items-center gap-1 min-w-0 max-sm:w-full">
            {/* Blueprint name — dropdown trigger or inline edit */}
            <div ref={blueprintMenuRef} className="relative min-w-0 max-sm:flex-1">
              {isEditingName ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-[15px] font-medium text-[var(--fg-dim)] leading-tight shrink-0">Blueprint:</span>
                  <input
                    ref={nameInputRef}
                    type="text"
                    value={blueprintName}
                    onChange={(e) => setBlueprintName(e.target.value)}
                    placeholder={ingredients.length >= 2
                      ? `${ingredients[0].name} + ${ingredients[1].name}${ingredients.length > 2 ? ` + ${ingredients.length - 2} more` : ''}`
                      : 'Untitled'}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setIsEditingName(false); }}
                    autoFocus
                    className="min-w-0 w-full max-w-[260px] bg-white border border-[var(--fg-muted)] rounded-lg px-2.5 py-1 text-[15px] font-bold text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none"
                  />
                  <button
                    onClick={() => setIsEditingName(false)}
                    className="w-6 h-6 rounded-md bg-[var(--fg)] text-white flex items-center justify-center shrink-0"
                  >
                    <Check size={11} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setBlueprintMenuOpen(!blueprintMenuOpen)}
                  className="flex items-center gap-1.5 min-w-0 group px-2 py-1 -mx-2 rounded-lg hover:bg-[var(--hover-bg)] transition-colors"
                >
                  <span className="text-[15px] font-medium text-[var(--fg-dim)] leading-tight shrink-0">Blueprint:</span>
                  <h2 className="text-[15px] font-bold text-[var(--fg)] leading-tight truncate">
                    {blueprintName || (ingredients.length >= 2
                      ? `${ingredients[0].name} + ${ingredients[1].name}${ingredients.length > 2 ? ` + ${ingredients.length - 2} more` : ''}`
                      : 'Untitled')}
                  </h2>
                  <ChevronDown
                    size={14}
                    className={`text-[var(--fg-dim)] shrink-0 transition-transform ${blueprintMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              )}

              {/* Blueprint dropdown menu */}
              {blueprintMenuOpen && (
                <div
                  className="absolute top-full left-0 mt-1.5 w-[340px] bg-white rounded-xl border border-[var(--border)] shadow-xl z-50 overflow-hidden"
                  style={{ boxShadow: '0 12px 40px rgba(0,0,0,0.12), 0 0 0 1px rgba(0,0,0,0.05)' }}
                >
                  {/* Current — rename action */}
                  <div className="px-3 pt-3 pb-2">
                    <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--fg-dim)] mb-2">Current</div>
                    <button
                      onClick={() => { setBlueprintMenuOpen(false); setIsEditingName(true); setTimeout(() => nameInputRef.current?.focus(), 0); }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--hover-bg)] transition-colors text-left group"
                    >
                      <span className="flex-1 text-[12px] font-semibold text-[var(--fg)] truncate">
                        {blueprintName || (ingredients.length >= 2
                          ? `${ingredients[0].name} + ${ingredients[1].name}${ingredients.length > 2 ? ` + ${ingredients.length - 2} more` : ''}`
                          : 'Untitled')}
                      </span>
                      <Pencil size={10} className="text-[var(--fg-dim)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </button>
                  </div>

                  {/* Save current */}
                  {isLoggedIn && ingredients.length >= 2 && (
                    <div className="px-3 pb-2">
                      <button
                        onClick={async () => {
                          if (savingRef.current) return;
                          savingRef.current = true;
                          setIsSaving(true);
                          try {
                            const displayName = blueprintName || (ingredients.length >= 2
                              ? `${ingredients[0].name} + ${ingredients[1].name}${ingredients.length > 2 ? ` + ${ingredients.length - 2} more` : ''}`
                              : 'Untitled Blueprint');
                            const bp = await saveBlueprintToStore({
                              name: displayName,
                              ingredientIds: ingredients.map((i) => i.id),
                              metadata: { overallHarmony, connectionSummary },
                            });
                            setSavedId(bp.id);
                            toast.success('Blueprint saved');
                            setTimeout(() => setSavedId(null), 3000);
                            setBlueprintMenuOpen(false);
                          } finally {
                            savingRef.current = false;
                            setIsSaving(false);
                          }
                        }}
                        disabled={isSaving || !!savedId}
                        aria-busy={isSaving}
                        className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-semibold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100 ${
                          savedId
                            ? 'bg-emerald-600 text-white'
                            : isSaving
                              ? 'bg-[var(--fg)] text-white opacity-60'
                              : 'bg-[var(--fg)] text-white hover:bg-[#111]'
                        }`}
                      >
                        {savedId ? (
                          <><CheckCircle2 size={12} /> Saved</>
                        ) : isSaving ? (
                          <><Loader2 size={12} className="animate-spin" /> Saving…</>
                        ) : (
                          <><Save size={12} /> Save current blueprint</>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Saved blueprints */}
                  {blueprints.length > 0 && (
                    <div className="border-t border-[var(--border-light)]">
                      <div className="px-3 pt-2.5 pb-1">
                        <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--fg-dim)]">
                          Saved ({blueprints.length})
                        </div>
                      </div>
                      <div className="max-h-[200px] overflow-y-auto px-3 pb-2 space-y-0.5 hide-scrollbar">
                        {blueprints.map((bp) => (
                          <div
                            key={bp.id}
                            className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--hover-bg)] transition-colors group cursor-pointer"
                            onClick={() => {
                              setComparisonSet(bp.ingredientIds);
                              setBlueprintName(bp.name);
                              setBlueprintMenuOpen(false);
                            }}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="text-[11px] font-semibold text-[var(--fg)] truncate">{bp.name}</div>
                              <div className="text-[11px] text-[var(--fg-dim)]">
                                {bp.ingredientIds.length} ingredients &middot; {Math.round(bp.metadata.overallHarmony * 100)}% harmony
                              </div>
                            </div>
                            <button
                              onClick={(e) => { e.stopPropagation(); deleteBlueprint(bp.id); toast.success('Blueprint deleted'); }}
                              className="shrink-0 w-5 h-5 rounded flex items-center justify-center text-[var(--fg-dim)] hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                              aria-label={`Delete ${bp.name}`}
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* New blueprint */}
                  <div className="border-t border-[var(--border-light)] px-3 py-2">
                    <button
                      onClick={() => {
                        setComparisonSet([]);
                        setBlueprintName('');
                        setBlueprintMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-semibold text-[var(--fg-muted)] border border-dashed border-[var(--border)] hover:bg-[var(--hover-bg)] hover:text-[var(--fg)] transition-colors"
                    >
                      <Plus size={12} />
                      New blueprint
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Generate title button — sits right next to the blueprint title */}
            {ingredients.length >= 1 && (
              <button
                onClick={handleGenerateTitle}
                disabled={isGeneratingTitle}
                title="Generate a creative title"
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--fg-dim)] hover:text-amber-600 hover:bg-amber-50 transition-colors disabled:opacity-50"
              >
                {isGeneratingTitle ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
              </button>
            )}
            </div>

            {/* Spacer — desktop only */}
            <div className="flex-1 max-sm:hidden" />

            {/* Actions group — PDF → Save → Close. Full-width on mobile with equal flex */}
            <div className="flex items-center gap-1.5 max-sm:w-full">
            {/* Right-aligned actions: PDF → Save → Close */}
            {isLoggedIn ? (
              <>
                <button
                  disabled={ingredients.length < 2 || isExporting}
                  onClick={async () => {
                    if (!svgRef.current || ingredients.length < 2) return;
                    setIsExporting(true);
                    try {
                      const displayName = blueprintName || (ingredients.length >= 2
                        ? `${ingredients[0].name} + ${ingredients[1].name}${ingredients.length > 2 ? ` + ${ingredients.length - 2} more` : ''}`
                        : 'Blueprint');
                      await exportBlueprintPdf({
                        blueprintName: displayName,
                        ingredients,
                        edges: edges.map(e => ({
                          fromId: e.fromId,
                          toId: e.toId,
                          overlapScore: e.overlapScore,
                          type: e.type,
                          isClassic: e.isClassic,
                          typeLabel: e.typeLabel,
                        })),
                        connectionSummary,
                        overallHarmony,
                        svgElement: svgRef.current,
                      });
                    } catch (err) {
                      console.error('PDF export failed:', err);
                    } finally {
                      setIsExporting(false);
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors active:scale-[0.97] shrink-0 max-sm:flex-1 max-sm:shrink ${
                    ingredients.length < 2 || isExporting
                      ? 'border-[var(--border-light)] text-[var(--fg-dim)] cursor-not-allowed'
                      : 'border-[var(--border)] text-[var(--fg)] hover:bg-[var(--hover-bg)]'
                  }`}
                >
                  {isExporting ? (
                    <><span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" /> Exporting…</>
                  ) : (
                    <><FileDown size={12} /> PDF</>
                  )}
                </button>
                <button
                  onClick={async () => {
                    if (savingRef.current) return;
                    savingRef.current = true;
                    setIsSaving(true);
                    try {
                      const displayName = blueprintName || (ingredients.length >= 2
                        ? `${ingredients[0].name} + ${ingredients[1].name}${ingredients.length > 2 ? ` + ${ingredients.length - 2} more` : ''}`
                        : 'Untitled Blueprint');
                      const bp = await saveBlueprintToStore({
                        name: displayName,
                        ingredientIds: ingredients.map((i) => i.id),
                        metadata: { overallHarmony, connectionSummary },
                      });
                      setSavedId(bp.id);
                      toast.success('Blueprint saved');
                      setTimeout(() => setSavedId(null), 3000);
                    } finally {
                      savingRef.current = false;
                      setIsSaving(false);
                    }
                  }}
                  disabled={ingredients.length < 2 || isSaving || !!savedId}
                  aria-busy={isSaving}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all active:scale-[0.97] disabled:cursor-not-allowed disabled:active:scale-100 shrink-0 max-sm:flex-1 max-sm:shrink ${
                    savedId
                      ? 'bg-emerald-600 text-white'
                      : isSaving
                        ? 'bg-[var(--fg)] text-white opacity-60'
                        : ingredients.length < 2
                          ? 'bg-[var(--hover-bg)] text-[var(--fg-dim)]'
                          : 'bg-[var(--fg)] text-white hover:bg-[#111]'
                  }`}
                >
                  {savedId ? (
                    <><CheckCircle2 size={12} /> Saved</>
                  ) : isSaving ? (
                    <><Loader2 size={12} className="animate-spin" /> Saving…</>
                  ) : (
                    <><Save size={12} /> Save</>
                  )}
                </button>
              </>
            ) : (
              <a
                href={`${import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV ? 'http://localhost:3001' : '')}/api/auth/google`}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold
                           bg-[var(--hover-bg)] text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors shrink-0 max-sm:flex-1"
              >
                <Lock size={10} /> Log in to save
              </a>
            )}

            {/* Close */}
            <button
              onClick={handleClose}
              aria-label="Close Flavor Lab"
              className="w-8 h-8 flex items-center justify-center rounded-full text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors shrink-0 max-sm:flex-1 max-sm:w-auto max-sm:h-8 max-sm:rounded-lg max-sm:border max-sm:border-[var(--border)]"
            >
              <X size={16} />
            </button>
            </div>
          </div>

          {/* Ingredient pills + inline search + remix dropdown */}
          <div className="flex flex-wrap items-center gap-1.5">
            {ingredients.map((ing) => {
              const color = groupColor(getFoodGroup(ing.category).groupId);
              return (
                <span
                  key={ing.id}
                  className="inline-flex items-center gap-1.5 pl-2.5 pr-2 py-0.5 rounded-full text-[12px] font-semibold bg-[var(--hover-bg)] border border-[var(--border-light)] text-[var(--fg)] transition-colors max-sm:h-7 max-sm:py-0 max-sm:px-3"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  {ing.name}
                  <button
                    onClick={() => removeIngredient(ing.id)}
                    className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-black/10 transition-colors text-[var(--fg-dim)]"
                  >
                    <X size={10} />
                  </button>
                </span>
              );
            })}

            {/* Inline search */}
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
                <div className="absolute top-full left-0 mt-1.5 w-[220px] bg-white rounded-xl shadow-lg border border-[var(--border-light)] overflow-hidden z-50">
                  {searchResults.map((ing) => {
                    const c = groupColor(getFoodGroup(ing.category).groupId);
                    return (
                      <button
                        key={ing.id}
                        onClick={() => handleSearchAdd(ing)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--hover-bg)] transition-colors"
                      >
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                          style={{ backgroundColor: c }}
                        >
                          {ing.name[0]?.toUpperCase()}
                        </span>
                        <span className="flex-1 min-w-0 truncate text-[12px] font-medium text-[var(--fg)]">
                          {ing.name}
                        </span>
                        <span className="text-[11px] text-[var(--fg-dim)] shrink-0">{getFoodGroup(ing.category).groupName}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        </div>

        {/* ── Main content ── */}
        <div className="flex-1 flex min-h-0 relative overflow-hidden rounded-b-2xl">

          {/* ── Graph Area ── */}
          <div
            ref={graphRef}
            className="flex-1 relative overflow-hidden"
            style={{ backgroundImage: 'radial-gradient(circle, #d1d5db 1px, transparent 1px)', backgroundSize: '20px 20px' }}
          >
            {!canGraph ? (
              /* ── Empty state: Onboarding ── */
              <div className="absolute inset-0 overflow-y-auto hide-scrollbar">
                <div className="flex flex-col items-center px-8 py-10 min-h-full">

                  {/* Hero */}
                  <div className="relative mb-8">
                    <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
                      style={{
                        background: 'linear-gradient(135deg, #e07a5f, #81b29a)',
                        boxShadow: '0 8px 32px rgba(224,122,95,0.25)',
                      }}>
                      <FlaskConical size={26} className="text-white" />
                    </div>
                    <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white border-2 border-[#81b29a] flex items-center justify-center">
                      <Sparkles size={9} className="text-[#81b29a]" />
                    </div>
                  </div>

                  <h3 className="text-[20px] font-bold text-[var(--fg)] mb-1.5 tracking-tight">Flavor Lab</h3>
                  <p className="text-[12px] text-[var(--fg-muted)] text-center max-w-[320px] leading-relaxed mb-8">
                    Discover how ingredients connect through shared flavor compounds.
                    Add ingredients above, start from a classic pairing, or load a saved blueprint.
                  </p>

                  {/* Quick-start cards grid */}
                  <div className="w-full max-w-[520px] space-y-5">

                    {/* Classic pairings */}
                    <div>
                      <div className="flex items-center gap-2 mb-2.5">
                        <Star size={11} className="text-amber-500" />
                        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--fg-muted)]">Start with a classic</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {classicStarterPairs.map(([a, b]) => {
                          const colorA = groupColor(getFoodGroup(a.category).groupId);
                          const colorB = groupColor(getFoodGroup(b.category).groupId);
                          const score = getTraditionalScore(a.name, b.name);
                          return (
                            <button
                              key={`${a.id}-${b.id}`}
                              onClick={() => { addToComparison(a.id); addToComparison(b.id); }}
                              className="flex items-center gap-3 p-3 rounded-xl border border-white/40 bg-white/60 backdrop-blur-sm hover:bg-white/80 hover:border-[var(--border)] transition-all text-left group active:scale-[0.98] shadow-sm"
                            >
                              <div className="flex -space-x-1.5 shrink-0">
                                <span className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-[11px] font-bold text-white shadow-sm"
                                  style={{ backgroundColor: colorA }}>
                                  {a.name[0]?.toUpperCase()}
                                </span>
                                <span className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-[11px] font-bold text-white shadow-sm"
                                  style={{ backgroundColor: colorB }}>
                                  {b.name[0]?.toUpperCase()}
                                </span>
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-semibold text-[var(--fg)] truncate">
                                  {a.name} + {b.name}
                                </div>
                                <div className="text-[11px] text-[var(--fg-dim)] flex items-center gap-1">
                                  <Star size={8} className="text-amber-500 fill-amber-500" />
                                  {score >= 0.95 ? 'Iconic' : score >= 0.85 ? 'Very classic' : 'Classic'}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Saved blueprints */}
                    {blueprints.length > 0 && (
                      <div>
                        <div className="flex items-center gap-2 mb-2.5">
                          <FolderOpen size={11} className="text-[var(--fg-muted)]" />
                          <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--fg-muted)]">Your blueprints</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {blueprints.slice(0, 4).map((bp) => (
                            <button
                              key={bp.id}
                              onClick={() => {
                                setComparisonSet(bp.ingredientIds);
                                setBlueprintName(bp.name);
                              }}
                              className="flex items-center gap-3 p-3 rounded-xl border border-white/40 bg-white/60 backdrop-blur-sm hover:bg-white/80 hover:border-[var(--border)] transition-all text-left group active:scale-[0.98] shadow-sm"
                            >
                              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                                style={{ background: 'linear-gradient(135deg, #26465310, #81b29a10)', border: '1px solid #e5e7eb' }}>
                                <span className="text-[11px] font-bold text-[var(--fg-muted)]">{bp.ingredientIds.length}</span>
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-semibold text-[var(--fg)] truncate">{bp.name}</div>
                                <div className="text-[11px] text-[var(--fg-dim)]">
                                  {Math.round(bp.metadata.overallHarmony * 100)}% harmony
                                </div>
                              </div>
                              <ArrowRight size={10} className="text-[var(--fg-dim)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Ask AI */}
                    <div>
                      <div className="flex items-center gap-2 mb-2.5">
                        <MessageSquareText size={11} className="text-[var(--fg-muted)]" />
                        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--fg-muted)]">Ask the AI assistant</span>
                        <ArrowRight size={9} className="text-[var(--fg-dim)]" />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { q: 'Build a dessert around lavender', color: '#8b5cf6' },
                          { q: 'What bridges chocolate and chili?', color: '#e07a5f' },
                          { q: 'Create a bold umami combination', color: '#264653' },
                          { q: 'Suggest a summer salad pairing', color: '#81b29a' },
                        ].map(({ q, color }) => (
                          <button
                            key={q}
                            onClick={() => {
                              // Focus the chat input and pre-fill the question
                              const chatInput = document.querySelector<HTMLTextAreaElement>('[data-chat-input]');
                              if (chatInput) {
                                chatInput.focus();
                                // Dispatch input event to trigger React state
                                const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
                                  window.HTMLTextAreaElement.prototype, 'value',
                                )?.set;
                                nativeInputValueSetter?.call(chatInput, q);
                                chatInput.dispatchEvent(new Event('input', { bubbles: true }));
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium border backdrop-blur-sm transition-all hover:shadow-sm active:scale-[0.98]"
                            style={{ borderColor: `${color}30`, color, backgroundColor: `${color}12` }}
                          >
                            <Sparkles size={9} />
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* How it works */}
                    <div className="pt-2 border-t border-[var(--border-light)]">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--fg-dim)]">How it works</span>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        {[
                          { step: '1', title: 'Add ingredients', desc: 'Search above or pick a classic pairing to get started' },
                          { step: '2', title: 'Explore connections', desc: 'See compound overlaps, harmony scores, and pairing types' },
                          { step: '3', title: 'Save & export', desc: 'Save blueprints to revisit later, or export as PDF' },
                        ].map(({ step, title, desc }) => (
                          <div key={step} className="text-center p-3 rounded-xl bg-white/60 backdrop-blur-sm border border-white/40 shadow-sm">
                            <div className="w-6 h-6 rounded-full bg-[var(--fg)] text-white text-[11px] font-bold flex items-center justify-center mx-auto mb-2">
                              {step}
                            </div>
                            <div className="text-[11px] font-semibold text-[var(--fg)] mb-0.5">{title}</div>
                            <div className="text-[11px] text-[var(--fg-dim)] leading-relaxed">{desc}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                  </div>
                </div>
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
                    {/* Edges */}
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
                              strokeWidth={isHovered ? thickness + 1.5 : thickness}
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

                    {/* Nodes */}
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
                            {/* Delete button — top-right of node */}
                            {isHovered && (
                              <g
                                className="node-delete-btn"
                                transform={`translate(${NODE_RADIUS * 0.7}, ${-NODE_RADIUS * 0.7})`}
                                onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); removeFromComparison(id); setHoveredNode(null); }}
                                style={{ cursor: 'pointer' }}
                              >
                                <circle r={10} fill="white" stroke="#e5e7eb" strokeWidth={1.5} />
                                <path d="M-3.5,-3.5 L3.5,3.5 M3.5,-3.5 L-3.5,3.5" stroke="#9ca3af" strokeWidth={1.8} strokeLinecap="round" />
                              </g>
                            )}
                          </g>
                        );
                      })}
                    </g>
                  </g>
                </svg>

                {/* Overlap bar — top-left overlay on graph (always visible) */}
                <div className="absolute top-3 left-3 z-10 px-3 py-2 rounded-xl bg-white/80 backdrop-blur-sm border border-[var(--border-light)] shadow-sm"
                  style={{ minWidth: '180px' }}>
                  {connectionSummary.total > 0 ? (
                    <>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[var(--fg-dim)]">Overlap</span>
                          <div className="flex items-center gap-1.5">
                            {connectionSummary.harmony > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium" style={{ color: TYPE_STYLES.harmony.color }}>
                                <span className="w-1 h-1 rounded-full" style={{ backgroundColor: TYPE_STYLES.harmony.color }} />
                                {connectionSummary.harmony}
                              </span>
                            )}
                            {connectionSummary.bridge > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium" style={{ color: TYPE_STYLES.bridge.color }}>
                                <span className="w-1 h-1 rounded-full" style={{ backgroundColor: TYPE_STYLES.bridge.color }} />
                                {connectionSummary.bridge}
                              </span>
                            )}
                            {connectionSummary.contrast > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium" style={{ color: TYPE_STYLES.contrast.color }}>
                                <span className="w-1 h-1 rounded-full" style={{ backgroundColor: TYPE_STYLES.contrast.color }} />
                                {connectionSummary.contrast}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="text-[11px] font-mono font-bold tabular-nums text-[var(--fg)]">{Math.round(overallHarmony * 100)}%</span>
                      </div>
                      <div className="h-1.5 bg-[var(--border-light)] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.round(overallHarmony * 100)}%`,
                            background: `linear-gradient(90deg, ${TYPE_STYLES.contrast.color}, ${TYPE_STYLES.bridge.color}, ${TYPE_STYLES.harmony.color})`,
                          }}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[var(--fg-dim)]">Overlap</span>
                      <span className="text-[11px] text-[var(--fg-dim)]">No pairing data yet</span>
                    </div>
                  )}
                </div>

                {/* Remix — below overlap indicator (always visible) */}
                <div ref={remixWrapperRef} className="absolute top-[62px] left-3 z-10">
                  <button
                    onClick={() => setRemixOpen(!remixOpen)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold transition-all shadow-sm ${
                      remixOpen
                        ? 'bg-[#e07a5f] text-white shadow-md'
                        : 'bg-[#e07a5f]/90 text-white hover:bg-[#e07a5f] hover:shadow-md'
                    }`}
                  >
                    <Sparkles size={12} />
                    Remix
                    {remixSuggestions.length > 0 && (
                      <span className="w-4 h-4 rounded-full text-[11px] font-bold flex items-center justify-center"
                        style={{ background: 'rgba(255,255,255,0.25)' }}>
                        {remixSuggestions.length}
                      </span>
                    )}
                    <ChevronDown size={11} className={`transition-transform ${remixOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {remixOpen && (
                    <div className="absolute top-full left-0 mt-1.5 w-[280px] bg-white rounded-xl border border-[var(--border)] overflow-hidden z-50"
                      style={{ boxShadow: '0 12px 40px rgba(0,0,0,0.12)' }}>
                      {remixSuggestions.length > 0 ? (
                        <>
                          <div className="px-3 pt-2 pb-1 text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--fg-dim)]">
                            Suggested next ingredient
                          </div>
                          {remixSuggestions.map((sug) => {
                            const color = groupColor(getFoodGroup(sug.ingredient.category).groupId);
                            return (
                              <button
                                key={sug.id}
                                onClick={() => { addToComparison(sug.id); setRemixOpen(false); }}
                                className="flex items-center gap-2.5 w-full px-3 py-2 hover:bg-[var(--hover-bg)] transition-colors text-left"
                              >
                                <span
                                  className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                                  style={{ backgroundColor: color }}
                                >
                                  {sug.ingredient.name[0]?.toUpperCase()}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <div className="text-[11px] font-semibold text-[var(--fg)] truncate">{sug.ingredient.name}</div>
                                  <div className="text-[11px] text-[var(--fg-muted)] truncate flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: TYPE_STYLES[sug.bestType].color }} />
                                    {sug.reason}
                                  </div>
                                </div>
                                {sug.classicWith.length > 0 && (
                                  <Star size={10} className="text-amber-500 fill-amber-500 shrink-0" />
                                )}
                                <Plus size={12} className="text-[var(--fg-dim)] shrink-0" />
                              </button>
                            );
                          })}
                        </>
                      ) : (
                        /* Empty state — proactive suggestions */
                        <div className="px-3 py-3 space-y-2.5">
                          <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--fg-dim)]">
                            No pairing data — try adding
                          </div>
                          {['garlic', 'lemon', 'butter', 'basil', 'chocolate'].map((name) => {
                            const ing = allIngredients.find((i) => i.name.toLowerCase() === name);
                            if (!ing || comparisonSet.has(ing.id)) return null;
                            const color = groupColor(getFoodGroup(ing.category).groupId);
                            return (
                              <button
                                key={ing.id}
                                onClick={() => { addToComparison(ing.id); setRemixOpen(false); }}
                                className="flex items-center gap-2.5 w-full px-2 py-1.5 rounded-lg hover:bg-[var(--hover-bg)] transition-colors text-left"
                              >
                                <span
                                  className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                                  style={{ backgroundColor: color }}
                                >
                                  {ing.name[0]?.toUpperCase()}
                                </span>
                                <span className="text-[11px] font-medium text-[var(--fg)]">{ing.name}</span>
                                <Plus size={11} className="text-[var(--fg-dim)] shrink-0 ml-auto" />
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Shuffle suggestions */}
                      <div className="border-t border-[var(--border-light)] px-3 py-2">
                        {shuffledSuggestions.length > 0 && remixSeed > 0 && (
                          <>
                            <div className="px-0 pt-0.5 pb-1 text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--fg-dim)]">
                              More ideas
                            </div>
                            {shuffledSuggestions.slice(0, 4).map((sug) => {
                              const color = groupColor(getFoodGroup(sug.ingredient.category).groupId);
                              return (
                                <button
                                  key={sug.ingredient.id}
                                  onClick={() => { addToComparison(sug.ingredient.id); setRemixOpen(false); }}
                                  className="flex items-center gap-2.5 w-full px-2 py-1.5 rounded-lg hover:bg-[var(--hover-bg)] transition-colors text-left"
                                >
                                  <span
                                    className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                                    style={{ backgroundColor: color }}
                                  >
                                    {sug.ingredient.name[0]?.toUpperCase()}
                                  </span>
                                  <span className="flex-1 text-[11px] font-medium text-[var(--fg)] truncate">{sug.ingredient.name}</span>
                                  <Plus size={11} className="text-[var(--fg-dim)] shrink-0" />
                                </button>
                              );
                            })}
                          </>
                        )}
                        <button
                          onClick={handleRemixShuffle}
                          className="w-full flex items-center justify-center gap-2 px-3 py-2 mt-1 rounded-lg text-[11px] font-bold text-[#e07a5f] bg-[#e07a5f]/[0.08] hover:bg-[#e07a5f]/[0.14] border border-[#e07a5f]/20 transition-all active:scale-[0.98]"
                        >
                          <Shuffle size={13} />
                          Show different suggestions
                        </button>
                      </div>
                    </div>
                  )}
                </div>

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
                  <span className="text-[11px] font-mono text-[var(--fg-dim)] text-center mt-0.5 tabular-nums">
                    {zoomLevel}%
                  </span>
                </div>

                {/* Legend */}
                <div className="absolute bottom-3 left-3 flex items-center gap-3 px-3 py-2 rounded-xl bg-white/70 backdrop-blur-sm border border-[var(--border-light)] z-20">
                  <span className="relative group inline-flex items-center gap-1 text-[11px] text-[var(--fg-muted)] cursor-default">
                    <Blend size={9} style={{ color: TYPE_STYLES.harmony.color }} />
                    <span className="w-3 h-[1.5px] rounded" style={{ backgroundColor: TYPE_STYLES.harmony.color }} />
                    Harmony
                    <span className="absolute bottom-full left-0 mb-2 px-2.5 py-1.5 rounded-lg bg-[var(--fg)] text-white text-[11px] font-medium leading-snug w-[180px] opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 shadow-lg">High compound overlap — these ingredients share many flavors</span>
                  </span>
                  <span className="relative group inline-flex items-center gap-1 text-[11px] text-[var(--fg-muted)] cursor-default">
                    <Contrast size={9} style={{ color: TYPE_STYLES.contrast.color }} />
                    <span className="w-3 border-t-[1.5px] border-dashed" style={{ borderColor: TYPE_STYLES.contrast.color }} />
                    Contrast
                    <span className="absolute bottom-full left-0 mb-2 px-2.5 py-1.5 rounded-lg bg-[var(--fg)] text-white text-[11px] font-medium leading-snug w-[180px] opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 shadow-lg">Low overlap — complementary flavors that create tension</span>
                  </span>
                  <span className="relative group inline-flex items-center gap-1 text-[11px] text-[var(--fg-muted)] cursor-default">
                    <GitBranch size={9} style={{ color: TYPE_STYLES.bridge.color }} />
                    <span className="w-3 border-t-[1.5px] border-dotted" style={{ borderColor: TYPE_STYLES.bridge.color }} />
                    Bridge
                    <span className="absolute bottom-full left-0 mb-2 px-2.5 py-1.5 rounded-lg bg-[var(--fg)] text-white text-[11px] font-medium leading-snug w-[180px] opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 shadow-lg">Medium overlap — links two flavor worlds together</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--fg-muted)]">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 text-white text-[6px] font-bold flex items-center justify-center leading-none">C</span>
                    Classic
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
                          <div className="text-amber-600 font-semibold flex items-center gap-1">
                            <Star size={9} className="fill-amber-500" /> Classic pairing
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* ── Sidebar: AI Chat (hidden on mobile — use the floating chat instead) ── */}
          {!isMobile && (
            <div className="w-[340px] shrink-0 border-l border-[var(--border-light)] flex flex-col overflow-hidden bg-[var(--bg-panel)]">
              <FlavorLabChat ingredients={ingredients} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
