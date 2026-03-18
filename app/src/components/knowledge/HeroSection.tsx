import { useRef, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Radar } from 'lucide-react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { IngredientDetails } from '../../hooks/useIngredientDetails';
import { useFlavorStore } from '../../store/flavorStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { getFlavorColor } from '../../utils/flavorColors';

gsap.registerPlugin(useGSAP);

interface Props {
  details: IngredientDetails;
}

export function HeroSection({ details }: Props) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const dnaRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);

  const { ingredient, imageUrl, compounds, complementary, contrasting } = details;
  const foodGroup = getFoodGroup(ingredient.category);
  const color = groupColor(foodGroup.groupId);

  const totalPairings = complementary.length + contrasting.length;
  const cuisineCount = ingredient.cuisines.length;
  const traits = ingredient.clusterLabel
    ? ingredient.clusterLabel.split('(')[0].split(',').map((t) => t.trim()).filter(Boolean)
    : [];

  // Unique flavor count
  const uniqueFlavorCount = useMemo(() => {
    const set = new Set<string>();
    for (const c of compounds) {
      for (const fp of c.flavorProfile) set.add(fp);
    }
    return set.size;
  }, [compounds]);

  // Avg overlap across all pairings
  const avgOverlap = useMemo(() => {
    const all = [...complementary, ...contrasting];
    if (all.length === 0) return 0;
    return all.reduce((sum, d) => sum + d.pairing.overlapScore, 0) / all.length;
  }, [complementary, contrasting]);

  // DNA bar segments
  const dnaSegments = useMemo(() => {
    const flavorCounts = new Map<string, number>();
    for (const c of compounds) {
      for (const fp of c.flavorProfile) {
        flavorCounts.set(fp, (flavorCounts.get(fp) || 0) + 1);
      }
    }
    const sorted = [...flavorCounts.entries()].sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((s, [, c]) => s + c, 0) || 1;
    return sorted.map(([flavor, count]) => ({
      color: getFlavorColor(flavor),
      flavor,
      width: (count / total) * 100,
    }));
  }, [compounds]);

  // Entrance animations
  useGSAP(() => {
    if (!sectionRef.current) return;

    // DNA bar
    if (dnaRef.current) {
      gsap.from(dnaRef.current, {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.8,
        ease: 'power3.out',
        delay: 0.3,
      });
    }

    // Stat boxes count-up
    const countEls = sectionRef.current.querySelectorAll('[data-hero-count]');
    countEls.forEach((el) => {
      const target = Number((el as HTMLElement).dataset.heroCount) || 0;
      const obj = { val: 0 };
      gsap.to(obj, {
        val: target,
        duration: 1.2,
        ease: 'power2.out',
        delay: 0.5,
        onUpdate() {
          el.textContent = Math.round(obj.val).toLocaleString();
        },
      });
    });
  }, { scope: sectionRef, dependencies: [ingredient.id] });

  const [imgError, setImgError] = useState(false);

  return (
    <div ref={sectionRef} className="px-8 pt-8 pb-6">
      <div className="flex items-start gap-6">
        {/* Large image */}
        <div
          className="w-[160px] h-[160px] overflow-hidden shrink-0 rounded-2xl border-2"
          style={{ borderColor: color, boxShadow: `0 0 24px ${color}22` }}
        >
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
              style={{ backgroundColor: '#f3f4f6', color: '#1a1a1a' }}
            >
              {ingredient.name[0]?.toUpperCase()}
            </div>
          )}
        </div>

        {/* Name + metadata */}
        <div className="flex-1 min-w-0 pt-1">
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-4xl font-bold text-[var(--fg)] leading-tight">
              {ingredient.name}
            </h1>
            <button
              onClick={() => {
                selectIngredient(ingredient.id);
                navigate('/');
              }}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-semibold border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--fg-dim)] hover:bg-[var(--hover-bg)] transition-colors"
            >
              <Radar size={14} />
              See in Graph
            </button>
          </div>
          <p className="text-base text-[var(--fg-muted)] mt-1">
            {ingredient.category}
          </p>

          {/* Food group pill */}
          <div className="flex items-center gap-2 mt-3">
            <span
              className="px-3 py-1 text-xs font-semibold rounded-full text-white"
              style={{ backgroundColor: color }}
            >
              {foodGroup.groupName}
            </span>
          </div>

          {/* Cluster trait pills */}
          <div className="flex flex-wrap gap-1.5 mt-3">
            {traits.map((trait) => (
              <span
                key={trait}
                className="px-2.5 py-1 text-[11px] font-medium rounded-md"
                style={{ backgroundColor: '#374151', color: '#fff' }}
              >
                {trait}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Description */}
      <p className="mt-5 text-sm leading-relaxed text-[var(--fg-muted)]">
        {ingredient.description}
      </p>

      {/* DNA bar */}
      <div
        ref={dnaRef}
        className="mt-6 h-4 overflow-hidden flex border border-[var(--border)] rounded-full"
      >
        {dnaSegments.map((seg) => (
          <div
            key={seg.flavor}
            className="h-full relative group"
            style={{
              width: `${Math.max(seg.width, 0.5)}%`,
              backgroundColor: seg.color,
            }}
          >
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded text-[9px] font-bold text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-30" style={{ backgroundColor: '#374151' }}>
              {seg.flavor}
            </div>
          </div>
        ))}
      </div>

      {/* Top 3 dominant flavors */}
      {dnaSegments.length > 0 && (
        <div className="mt-3 flex items-center gap-2">
          {dnaSegments.slice(0, 3).map((seg) => (
            <span
              key={seg.flavor}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border border-[var(--border-light)]"
              style={{ color: seg.color }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              {seg.flavor}
            </span>
          ))}
        </div>
      )}

      {/* Stat boxes */}
      <div className="mt-6 grid grid-cols-4 gap-4">
        {[
          { label: 'Compounds', value: compounds.length },
          { label: 'Pairings', value: totalPairings },
          { label: 'Cuisines', value: cuisineCount },
          { label: 'Flavors', value: uniqueFlavorCount },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-[var(--bg)] border border-[var(--border-light)] rounded-xl p-4 text-center"
          >
            <div
              data-hero-count={stat.value}
              className="text-3xl font-bold text-[var(--fg)]"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              0
            </div>
            <div className="text-xs text-[var(--fg-muted)] mt-1 font-medium">
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {/* Avg overlap */}
      {totalPairings > 0 && (
        <div className="mt-3 text-center">
          <span
            className="text-xs text-[var(--fg-muted)]"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            {Math.round(avgOverlap * 100)}% avg overlap
          </span>
        </div>
      )}
    </div>
  );
}
