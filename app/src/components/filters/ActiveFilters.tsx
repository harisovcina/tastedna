import { X } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { getFlavorColor } from '../../utils/flavorColors';

export function ActiveFilters() {
  const activeFilters = useFlavorStore((s) => s.activeFilters);
  const toggleFilter = useFlavorStore((s) => s.toggleFilter);
  const clearFilters = useFlavorStore((s) => s.clearFilters);

  const pills: { type: 'tasteProfile' | 'cuisine' | 'category'; value: string; color?: string }[] = [];

  for (const t of activeFilters.tasteProfile) {
    pills.push({ type: 'tasteProfile', value: t, color: getFlavorColor(t) });
  }
  for (const c of activeFilters.category) {
    pills.push({ type: 'category', value: c });
  }
  for (const c of activeFilters.cuisine) {
    pills.push({ type: 'cuisine', value: c });
  }

  if (pills.length === 0) return null;

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {pills.map((pill) => (
        <span
          key={`${pill.type}-${pill.value}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/80 border border-[var(--border)] text-[var(--fg)]"
        >
          {pill.color && (
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: pill.color }}
            />
          )}
          {pill.value}
          <button
            onClick={() => toggleFilter(pill.type, pill.value)}
            className="text-[var(--fg-dim)] hover:text-[var(--fg)] ml-0.5"
          >
            <X size={10} />
          </button>
        </span>
      ))}
      {pills.length > 1 && (
        <button
          onClick={clearFilters}
          className="text-[10px] text-[var(--fg-muted)] hover:text-[var(--fg)] ml-1"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
