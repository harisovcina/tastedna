import { useRef, useMemo } from 'react';
import type { IngredientDetails } from '../../hooks/useIngredientDetails';
import { getCuisineFlag } from '../../utils/cuisineFlags';

const REGION_MAP: Record<string, string> = {
  // East Asian
  Chinese: 'East Asian', Japanese: 'East Asian', Korean: 'East Asian',
  Thai: 'East Asian', Vietnamese: 'East Asian', Filipino: 'East Asian',
  Malaysian: 'East Asian', Indonesian: 'East Asian', Taiwanese: 'East Asian',
  // South Asian
  Indian: 'South Asian', SouthAsian: 'South Asian', Pakistani: 'South Asian',
  Bangladeshi: 'South Asian', SriLankan: 'South Asian', Nepalese: 'South Asian',
  // European
  Italian: 'European', French: 'European', Spanish: 'European',
  Greek: 'European', German: 'European', British: 'European',
  Portuguese: 'European', Turkish: 'European', Russian: 'European',
  Scandinavian: 'European', EasternEuropean: 'European', Irish: 'European',
  Dutch: 'European', Belgian: 'European', Swiss: 'European',
  // American
  American: 'American', Mexican: 'American', Brazilian: 'American',
  Cajun: 'American', Caribbean: 'American', LatinAmerican: 'American',
  Peruvian: 'American', Argentine: 'American', Southern: 'American',
  // Middle Eastern
  MiddleEastern: 'Middle Eastern', Lebanese: 'Middle Eastern',
  Persian: 'Middle Eastern', Israeli: 'Middle Eastern', Arabic: 'Middle Eastern',
  Moroccan: 'Middle Eastern',
  // African
  African: 'African', Ethiopian: 'African', NorthAfrican: 'African',
  WestAfrican: 'African', SouthAfrican: 'African',
};

const REGION_ORDER = ['East Asian', 'South Asian', 'European', 'American', 'Middle Eastern', 'African'];

interface Props {
  details: IngredientDetails;
}

export function CuisineAtlas({ details }: Props) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { ingredient, complementary, contrasting } = details;
  const allPairings = [...complementary, ...contrasting];

  // Build cuisine data: frequency + top partners per cuisine
  const cuisineData = useMemo(() => {
    const cuisineInfo = new Map<string, { freq: number; partners: Map<string, number> }>();

    for (const p of allPairings) {
      for (const [cuisine, freq] of Object.entries(p.pairing.cuisineFrequency)) {
        if (!cuisineInfo.has(cuisine)) {
          cuisineInfo.set(cuisine, { freq: 0, partners: new Map() });
        }
        const info = cuisineInfo.get(cuisine)!;
        info.freq += freq;
        info.partners.set(
          p.ingredient.name,
          (info.partners.get(p.ingredient.name) || 0) + freq
        );
      }
    }

    // Also include the ingredient's own cuisines
    for (const c of ingredient.cuisines) {
      if (!cuisineInfo.has(c)) {
        cuisineInfo.set(c, { freq: 1, partners: new Map() });
      }
    }

    return cuisineInfo;
  }, [allPairings, ingredient.cuisines]);

  // Group by region
  const regionGroups = useMemo(() => {
    const groups = new Map<string, { cuisine: string; freq: number; topPartners: string[] }[]>();
    for (const region of REGION_ORDER) groups.set(region, []);
    groups.set('Other', []);

    for (const [cuisine, info] of cuisineData) {
      const region = REGION_MAP[cuisine] || 'Other';
      if (!groups.has(region)) groups.set(region, []);

      const topPartners = [...info.partners.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name]) => name);

      groups.get(region)!.push({ cuisine, freq: info.freq, topPartners });
    }

    // Sort within each region by frequency
    for (const items of groups.values()) {
      items.sort((a, b) => b.freq - a.freq);
    }

    // Filter out empty regions
    return [...groups.entries()].filter(([, items]) => items.length > 0);
  }, [cuisineData]);

  const hasCuisines = regionGroups.length > 0;

  return (
    <div ref={sectionRef} data-reveal-section className="px-8 py-6">
      <h3 data-section-header className="text-lg font-bold text-[var(--fg)] mb-1">
        Cuisine Atlas
      </h3>
      <p data-section-header className="text-sm text-[var(--fg-muted)] mb-6">
        Where this ingredient appears across world cuisines
      </p>

      {!hasCuisines ? (
        <div className="text-center py-12 text-[var(--fg-dim)] text-sm border border-dashed border-[var(--border-light)] rounded-xl">
          No cuisine data available for this ingredient
        </div>
      ) : (
        <div className="space-y-6">
          {regionGroups.map(([region, items]) => (
            <div key={region}>
              <div className="text-[10px] font-bold tracking-[0.2em] text-[var(--fg)] uppercase mb-3">
                {region}
              </div>
              <div className="grid grid-cols-3 gap-3">
                {items.map((item) => (
                  <div
                    key={item.cuisine}
                    data-stagger-item
                    className="bg-[var(--bg)] border border-[var(--border-light)] rounded-xl p-3 hover:border-[var(--border)] transition-colors"
                  >
                    <div className="text-sm font-semibold text-[var(--fg)]">
                      {getCuisineFlag(item.cuisine)} {item.cuisine}
                    </div>
                    <div
                      className="text-xs text-[var(--fg-muted)] mt-1 tabular-nums"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      {item.freq} co-occurrences
                    </div>
                    {item.topPartners.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.topPartners.map((name) => (
                          <span
                            key={name}
                            className="px-1.5 py-0.5 text-[9px] bg-[var(--bg-panel)] border border-[var(--border-light)] rounded text-[var(--fg-muted)]"
                          >
                            {name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
