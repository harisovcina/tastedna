import { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

type TabId = 'about' | 'scoring' | 'features' | 'limits';

const TABS: { id: TabId; label: string }[] = [
  { id: 'about', label: 'About' },
  { id: 'scoring', label: 'Scoring' },
  { id: 'features', label: 'Features' },
  { id: 'limits', label: 'Limits' },
];

const TAB_CONTENT: Record<TabId, { title: string; blocks: string[] }> = {
  about: {
    title: 'What powers TasteDNA',
    blocks: [
      'TasteDNA combines flavor chemistry with real-world cooking data to help you understand why ingredients work together — and discover new pairings you\u2019d never think to try.',
      '936 ingredients, 1,788 volatile flavor compounds from FlavorDB (gas chromatography data from IIT Delhi), and cuisine co-occurrence data from FlavorNet.',
      'On top of that, we analyzed 2.2 million recipes from RecipeNLG to extract ingredient popularity, co-occurrence patterns, and PMI scores (Pointwise Mutual Information) that reveal which pairings appear together more than random chance would predict.',
      'The result: every pairing is backed by both molecular science AND real-world recipe evidence.',
    ],
  },
  scoring: {
    title: 'How pairings are scored',
    blocks: [
      'Each pairing gets a unified culinary score from four signals: compound overlap (25%), recipe co-occurrence (30%), cuisine frequency (20%), and traditional/expert curation (25%).',
      'Compound overlap is a Jaccard coefficient — shared compounds divided by total unique compounds. Recipe co-occurrence uses normalized PMI from 2.2M recipes, which corrects for ingredient popularity (garlic appears everywhere, so garlic+onion needs to appear together MORE than chance to score high).',
      'Pairings are tagged automatically: "Classic" (expert-curated traditional pairings), "Crowd Fav" (strong recipe evidence without traditional recognition), "Surprising" (high compound overlap but rarely cooked together), or "Substitute" (same category, very high compound overlap).',
      'The progress bar on each card shows relative strength within the current view — in "Science says" it reflects compound overlap, in "Chefs say" it shows recipe count relative to the top pairing.',
      'When both data layers agree (e.g. high compound overlap AND strong recipe evidence), you\u2019ll see a green checkmark with "Science confirms" or "Chefs agree" on the card.',
    ],
  },
  features: {
    title: 'What you can do',
    blocks: [
      'Two pairing views — "Science says" ranks by shared flavor compounds (molecular overlap). "Chefs say" ranks by how often ingredients appear together in 2.2M real recipes. Same pairings, different lens.',
      'Filter tags — Narrow pairings to Classic (expert-curated), Crowd Fav (recipe-backed), or Surprising (high chemistry, low recipe evidence) combos.',
      'Chord diagram — Click any ingredient arc to see all its connections. Ribbons show compound overlap strength. Scroll to zoom, drag to pan.',
      'Flavor Lab — Add ingredients to the lab (flask button on pairing cards) to see how they connect as a group. Visualize harmony, contrast, and bridge relationships.',
      'Knowledge Base — Deep dive into any ingredient\u2019s full profile: compound library, connection map, recipe rankings, and cuisine atlas.',
      'AI Chef — Ask the AI about pairings, techniques, or plating ideas. It has access to all compound and recipe data through live tools.',
    ],
  },
  limits: {
    title: 'What this doesn\u2019t tell you',
    blocks: [
      'Flavor chemistry is a signal, not the whole story. Texture, temperature, cooking method, concentration, and personal biology all matter. Two ingredients can share compounds and still not work on a plate.',
      'Compound data reflects raw ingredients. Cooking creates new compounds (Maillard reaction, caramelization) that aren\u2019t captured here.',
      'Recipe data comes from RecipeNLG (2.2M English-language recipes). There\u2019s a bias toward Western cuisines. Some brilliant regional pairings may be underrepresented.',
      'Use this as a starting point for experimentation, not a rulebook. The best dishes come from understanding why something works, then breaking the rules intentionally.',
    ],
  },
};

export function InfoPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('about');

  const content = TAB_CONTENT[activeTab];

  return (
    <>
      {/* Trigger button — no fixed positioning, intended for use inside a toolbar */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Close info panel' : 'Open info panel'}
        aria-expanded={isOpen}
        className="inline-flex items-center justify-center w-[34px] h-[34px] rounded-full
                   bg-white/70 backdrop-blur-md border border-[var(--border)]
                   text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-muted)]
                   shadow-sm transition-colors"
      >
        {isOpen ? <X size={14} /> : <HelpCircle size={14} />}
      </button>

      {/* Panel */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="About TasteDNA"
          className="fixed top-18 right-5 z-50 w-[min(380px,calc(100vw-40px))] max-h-[70vh] flex flex-col
                     bg-white border border-[var(--border)]
                     rounded-xl shadow-lg overflow-hidden
                     animate-[info-panel-in_0.25s_ease-out]"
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
          <div className="flex-1 overflow-y-auto p-5" role="tabpanel">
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
