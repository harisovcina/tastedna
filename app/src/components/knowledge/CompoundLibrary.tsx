import { useRef, useState, useMemo } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { Compound, Ingredient } from '../../types/flavor';
import { getFlavorColor } from '../../utils/flavorColors';
import { useFlavorStore } from '../../store/flavorStore';

gsap.registerPlugin(useGSAP);

type SortMode = 'name' | 'profiles' | 'shared';

interface Props {
  compounds: Compound[];
  ingredient: Ingredient;
}

export function CompoundLibrary({ compounds, ingredient }: Props) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('profiles');
  const [flavorFilter, setFlavorFilter] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(30);

  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const compoundMap = useFlavorStore((s) => s.compoundMap);
  const ingredients = useFlavorStore((s) => s.ingredients);

  // All unique flavors in this ingredient's compounds
  const allFlavors = useMemo(() => {
    const set = new Set<string>();
    for (const c of compounds) {
      for (const fp of c.flavorProfile) set.add(fp);
    }
    return [...set].sort();
  }, [compounds]);

  // Filter + sort compounds
  const filtered = useMemo(() => {
    let list = [...compounds];

    if (search) {
      const q = search.toLowerCase();
      list = list.filter((c) =>
        c.name.toLowerCase().includes(q) ||
        c.flavorProfile.some((fp) => fp.toLowerCase().includes(q))
      );
    }

    if (flavorFilter) {
      list = list.filter((c) => c.flavorProfile.includes(flavorFilter));
    }

    switch (sortMode) {
      case 'name':
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'profiles':
        list.sort((a, b) => b.flavorProfile.length - a.flavorProfile.length);
        break;
      case 'shared': {
        // Sort by how many other ingredients share this compound
        const sharedCount = (c: Compound) => {
          let count = 0;
          for (const ing of ingredients) {
            if (ing.id !== ingredient.id && ing.compoundIds.includes(c.id)) count++;
          }
          return count;
        };
        list.sort((a, b) => sharedCount(b) - sharedCount(a));
        break;
      }
    }

    return list;
  }, [compounds, search, sortMode, flavorFilter, ingredients, ingredient.id]);

  const visible = filtered.slice(0, visibleCount);

  // Find ingredients sharing a compound
  const getSharedIngredients = (compoundId: string): Ingredient[] => {
    const result: Ingredient[] = [];
    for (const ing of ingredients) {
      if (ing.id !== ingredient.id && ing.compoundIds.includes(compoundId)) {
        result.push(ing);
        if (result.length >= 12) break;
      }
    }
    return result;
  };

  // Animate grid items on filter change
  useGSAP(() => {
    if (!sectionRef.current) return;
    const cards = sectionRef.current.querySelectorAll('[data-compound-card]');
    gsap.from(cards, {
      y: 16,
      opacity: 0,
      duration: 0.4,
      stagger: 0.04,
      ease: 'power3.out',
    });
  }, { scope: sectionRef, dependencies: [search, sortMode, flavorFilter, visibleCount] });

  const sortPills: { id: SortMode; label: string }[] = [
    { id: 'profiles', label: 'Profiles' },
    { id: 'name', label: 'Name' },
    { id: 'shared', label: 'Shared' },
  ];

  return (
    <div ref={sectionRef} data-reveal-section className="px-8 py-6">
      <h3 data-section-header className="text-lg font-bold text-[var(--fg)] mb-1">
        Compound Library
      </h3>
      <p data-section-header className="text-sm text-[var(--fg-muted)] mb-4">
        {compounds.length} volatile flavor compounds
      </p>

      {/* Search */}
      <div className="mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setVisibleCount(30); }}
          placeholder="Search compounds..."
          className="w-full px-4 py-2.5 text-sm bg-[var(--bg)] border border-[var(--border-light)] rounded-xl text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none focus:border-[var(--border)] transition-colors"
          style={{ backdropFilter: 'blur(8px)' }}
        />
      </div>

      {/* Sort pills */}
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[11px] font-bold tracking-[0.15em] text-[var(--fg-muted)] uppercase">Sort</span>
        {sortPills.map((pill) => (
          <button
            key={pill.id}
            onClick={() => setSortMode(pill.id)}
            className={`px-3 py-1 text-[11px] font-medium rounded-full border transition-colors ${
              sortMode === pill.id
                ? 'bg-[#374151] text-white border-[#374151]'
                : 'bg-[var(--bg)] text-[var(--fg-muted)] border-[var(--border-light)] hover:border-[var(--border)]'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Flavor filter chips */}
      <div className="flex flex-wrap gap-1.5 mb-5">
        {flavorFilter && (
          <button
            onClick={() => setFlavorFilter(null)}
            className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-[#374151] text-white"
          >
            {flavorFilter} &times;
          </button>
        )}
        {allFlavors.filter((f) => f !== flavorFilter).slice(0, 12).map((flavor) => (
          <button
            key={flavor}
            onClick={() => { setFlavorFilter(flavor); setVisibleCount(30); }}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-full bg-[var(--bg)] border border-[var(--border-light)] text-[var(--fg-muted)] hover:border-[var(--border)] transition-colors"
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getFlavorColor(flavor) }} />
            {flavor}
          </button>
        ))}
      </div>

      {/* 2-column grid */}
      <div className="grid grid-cols-2 gap-3">
        {visible.map((c) => {
          const intensity = Math.min(1, c.flavorProfile.length / 10);
          const isExpanded = expandedId === c.id;

          return (
            <div
              key={c.id}
              data-compound-card
              className="bg-[var(--bg)] border border-[var(--border-light)] rounded-xl p-3 cursor-pointer hover:border-[var(--border)] transition-colors"
              onClick={() => setExpandedId(isExpanded ? null : c.id)}
            >
              <div
                className="text-[11px] font-bold text-[var(--fg)] truncate mb-1.5"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {c.name}
              </div>

              {/* Flavor pills */}
              <div className="flex flex-wrap gap-1 mb-2">
                {c.flavorProfile.slice(0, 4).map((fp) => (
                  <span
                    key={fp}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] rounded bg-[var(--bg-panel)] border border-[var(--border-light)]"
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getFlavorColor(fp) }} />
                    {fp}
                  </span>
                ))}
                {c.flavorProfile.length > 4 && (
                  <span className="text-[11px] text-[var(--fg-dim)] self-center">
                    +{c.flavorProfile.length - 4}
                  </span>
                )}
              </div>

              {/* Intensity bar */}
              <div className="h-1 w-full bg-[var(--border-light)] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--fg)]"
                  style={{ width: `${intensity * 100}%` }}
                />
              </div>

              {/* Expanded: shared ingredients */}
              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-[var(--border-light)]">
                  <div className="text-[11px] font-bold tracking-[0.15em] text-[var(--fg-muted)] uppercase mb-2">
                    Also found in
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {getSharedIngredients(c.id).map((ing) => (
                      <span
                        key={ing.id}
                        className="px-2 py-0.5 text-[11px] bg-[var(--bg-panel)] border border-[var(--border-light)] rounded text-[var(--fg)]"
                      >
                        {ing.name}
                      </span>
                    ))}
                    {getSharedIngredients(c.id).length === 0 && (
                      <span className="text-[11px] text-[var(--fg-dim)]">Unique to this ingredient</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Show more */}
      {visibleCount < filtered.length && (
        <button
          onClick={() => setVisibleCount((c) => c + 30)}
          className="w-full mt-4 py-2.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border-light)] hover:border-[var(--border)] rounded-xl transition-colors"
        >
          Show more ({filtered.length - visibleCount} remaining)
        </button>
      )}

      {filtered.length === 0 && (
        <div className="text-center py-8 text-[var(--fg-dim)] text-sm">
          No compounds match your search
        </div>
      )}
    </div>
  );
}
