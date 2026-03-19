import { useState, useCallback } from 'react';
import { Plus, Check, Crosshair } from 'lucide-react';
import { useFlavorStore } from '../../store/flavorStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { getIngredientImageUrl } from '../../utils/ingredientImage';

interface Props {
  ingredientId: string;
  name: string;
}

export function ChatIngredientCard({ ingredientId, name }: Props) {
  const ingredientMap = useFlavorStore((s) => s.ingredientMap);
  const comparisonSet = useFlavorStore((s) => s.comparisonSet);
  const addToComparison = useFlavorStore((s) => s.addToComparison);
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);
  const [imgError, setImgError] = useState(false);

  const handleLocate = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    selectIngredient(ingredientId);
  }, [selectIngredient, ingredientId]);

  const handleAdd = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addToComparison(ingredientId);
  }, [addToComparison, ingredientId]);

  const ingredient = ingredientMap.get(ingredientId);
  if (!ingredient) {
    return <span className="font-medium text-[var(--fg)]">{name}</span>;
  }

  const fg = getFoodGroup(ingredient.category);
  const color = groupColor(fg.groupId);
  const imageUrl = getIngredientImageUrl(ingredient.name);
  const inLab = comparisonSet.has(ingredient.id);

  return (
    <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 -my-0.5 rounded-lg bg-[var(--hover-bg)] border border-[var(--border-light)] align-middle">
      <button
        onClick={handleLocate}
        aria-label="Show on diagram"
        className="group/loc relative shrink-0 w-5 h-5 rounded-md flex items-center justify-center transition-colors
                   bg-white border border-[var(--border)] text-[var(--fg-dim)]
                   hover:bg-amber-50 hover:border-amber-300 hover:text-amber-600"
      >
        <Crosshair size={10} strokeWidth={2.5} />
        <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5
                         px-2 py-1 rounded-md bg-[var(--fg)] text-white text-[11px] font-medium whitespace-nowrap
                         opacity-0 group-hover/loc:opacity-100 transition-opacity">
          Show on diagram
        </span>
      </button>
      <span className="w-5 h-5 rounded shrink-0 overflow-hidden inline-block">
        {!imgError ? (
          <img
            src={imageUrl}
            alt={ingredient.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <span
            className="w-full h-full flex items-center justify-center text-[11px] font-bold"
            style={{ backgroundColor: color + '20', color }}
          >
            {ingredient.name[0]?.toUpperCase()}
          </span>
        )}
      </span>
      <span className="text-[12px] font-semibold text-[var(--fg)]">{ingredient.name}</span>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
      <button
        onClick={handleAdd}
        aria-label={inLab ? 'In Flavor Lab' : 'Add to Flavor Lab'}
        className={`group/add relative shrink-0 w-5 h-5 rounded-md flex items-center justify-center transition-colors ${
          inLab
            ? 'bg-emerald-100 text-emerald-600'
            : 'bg-white border border-[var(--border)] text-[var(--fg-dim)] hover:bg-blue-50 hover:border-blue-300 hover:text-blue-600'
        }`}
      >
        {inLab ? <Check size={10} strokeWidth={3} /> : <Plus size={10} strokeWidth={3} />}
        <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5
                         px-2 py-1 rounded-md bg-[var(--fg)] text-white text-[11px] font-medium whitespace-nowrap
                         opacity-0 group-hover/add:opacity-100 transition-opacity">
          {inLab ? 'In Flavor Lab' : 'Add to Flavor Lab'}
        </span>
      </button>
    </span>
  );
}
