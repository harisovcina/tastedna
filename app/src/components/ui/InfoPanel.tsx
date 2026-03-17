import { useState, useRef, useEffect } from 'react';
import { HelpCircle, X } from 'lucide-react';
import gsap from 'gsap';

type TabId = 'data' | 'science' | 'diagram' | 'limits';

const TABS: { id: TabId; label: string }[] = [
  { id: 'data', label: 'Data' },
  { id: 'science', label: 'Science' },
  { id: 'diagram', label: 'Diagram' },
  { id: 'limits', label: 'Limits' },
];

const TAB_CONTENT: Record<TabId, { title: string; blocks: string[] }> = {
  data: {
    title: 'Where the data comes from',
    blocks: [
      'Two open datasets power everything here.',
      'FlavorDB is a database of 935 food ingredients and 1,788 volatile flavor compounds identified through gas chromatography. Each ingredient maps to a set of PubChem compound IDs. Each compound has a human-labeled flavor profile (sweet, smoky, citrus, etc). FlavorDB was built by researchers at IIT Delhi.',
      'FlavorNet is a recipe-level dataset of 1,530 ingredients scraped from major recipe sites across 69 cuisines. It tracks which ingredients appear together in real dishes. We use it to attach cuisine context: which cuisines use each ingredient, and how often two ingredients co-occur in a given cuisine.',
      'We fuzzy-match FlavorDB ingredients to FlavorNet using exact name matching, synonym resolution, and token-sorted Levenshtein distance (85% threshold). About 39% of FlavorDB ingredients find a FlavorNet match \u2014 these get cuisine data. The rest keep their compound profiles but lack cuisine enrichment.',
    ],
  },
  science: {
    title: 'How pairings are calculated',
    blocks: [
      'Two ingredients are "paired" when they share volatile compounds. The score between any two ingredients is a Jaccard similarity coefficient: the number of shared compounds divided by the total unique compounds across both. A score of 1.0 means identical compound profiles; 0.01 means almost nothing in common.',
      'Pairs need at least 3 shared compounds to be included. This isn\u2019t arbitrary \u2014 below 3, the overlaps are usually ubiquitous molecules (like water-soluble acids) that don\u2019t meaningfully predict flavor compatibility.',
      'Complementary pairings share many compounds (high overlap score). The food pairing hypothesis suggests these taste harmonious together. Think lemon + orange.',
      'Contrasting pairings share very few compounds (low overlap score). These create interesting contrast on the palate. Think chocolate + blue cheese.',
      'Ingredients are grouped into 12 clusters using hierarchical agglomerative clustering (Ward\u2019s method) on the Jaccard distance matrix. The cluster labels are generated from the top 3 flavor profiles and the dominant food category within each cluster.',
    ],
  },
  diagram: {
    title: 'Reading the chord diagram',
    blocks: [
      'Each arc on the outer ring is one ingredient. All arcs span the same angle so labels stay readable. Arc height (how far it extends inward) reflects how many pairings that ingredient has \u2014 taller arcs have more connections.',
      'Arcs are colored by food group (fruit, dairy, spice, meat, etc) and positioned by flavor similarity. Ingredients that cluster near each other on the ring have similar compound profiles.',
      'Small gray dots next to some arcs mark ingredients with cuisine data \u2014 they were matched to recipe datasets. Ingredients without a dot have compound profiles but no cuisine enrichment.',
      'Ribbons connecting two arcs represent shared compounds. Thicker, more opaque ribbons mean stronger chemical overlap. When nothing is selected, only pairs above a 0.3 overlap threshold are shown to avoid visual noise.',
      'Click any arc to select it. The diagram zooms in and highlights all connections for that ingredient. The side panel shows detailed pairing data, compound breakdown, and flavor profile.',
      'Scroll to zoom, drag to pan, double-click to reset the view.',
    ],
  },
  limits: {
    title: 'What this doesn\u2019t tell you',
    blocks: [
      'Shared volatile compounds are a useful signal, not the whole story. Flavor perception depends on concentration, temperature, texture, cooking method, and individual biology. Two ingredients can share 50 compounds and still taste terrible together if the ratios are wrong.',
      'The compound data comes from gas chromatography of raw ingredients. Cooking transforms compounds \u2014 the Maillard reaction alone creates hundreds of new volatiles. The data here reflects raw chemical profiles, not what happens in a pan.',
      'FlavorDB covers 935 ingredients. That\u2019s broad but not exhaustive. Many regional ingredients, fermented foods, and prepared products are missing.',
      'Cuisine frequency data depends on recipe datasets that skew toward English-language sources. Representation of non-Western cuisines is uneven.',
      'This is a research tool, not a recipe generator. Use the pairings as starting points for experimentation, not as rules.',
    ],
  },
};

export function InfoPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('data');
  const panelRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // Panel entrance animation
  useEffect(() => {
    if (!panelRef.current || !isOpen) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;
    const tween = gsap.fromTo(
      panelRef.current,
      { opacity: 0, y: 20, scale: 0.95 },
      { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: 'back.out(1.7)' }
    );
    return () => { tween.kill(); };
  }, [isOpen]);

  // Tab content transition
  useEffect(() => {
    if (!contentRef.current || !isOpen) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;
    const tween = gsap.fromTo(
      contentRef.current,
      { opacity: 0, y: 6 },
      { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }
    );
    return () => { tween.kill(); };
  }, [activeTab, isOpen]);

  const content = TAB_CONTENT[activeTab];

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Close info panel' : 'Open info panel'}
        aria-expanded={isOpen}
        className="fixed top-5 right-5 z-30 w-10 h-10 rounded-full flex items-center justify-center
                   bg-white/70 backdrop-blur-md border border-[var(--border)]
                   text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-muted)]
                   shadow-sm transition-colors"
      >
        {isOpen ? <X size={18} /> : <HelpCircle size={18} />}
      </button>

      {/* Panel */}
      {isOpen && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="About TasteDNA"
          className="fixed top-18 right-5 z-50 w-[min(380px,calc(100vw-40px))] max-h-[70vh] flex flex-col
                     bg-white/80 backdrop-blur-xl border border-[var(--border)]
                     rounded-xl shadow-lg overflow-hidden"
        >
          {/* Tab bar */}
          <div className="flex border-b border-[var(--border-light)] shrink-0" role="tablist">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 py-2.5 text-[11px] font-semibold tracking-wide transition-colors ${
                  activeTab === tab.id
                    ? 'text-[var(--fg)] border-b-2 border-[#374151]'
                    : 'text-[var(--fg-dim)] hover:text-[var(--fg-muted)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Content */}
          <div ref={contentRef} className="flex-1 overflow-y-auto p-5" role="tabpanel">
            <h3 className="text-sm font-bold text-[var(--fg)] mb-3">
              {content.title}
            </h3>
            <div className="space-y-3">
              {content.blocks.map((block, i) => (
                <p key={i} className="text-[12px] leading-relaxed text-[var(--fg-muted)]">
                  {block}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
