import { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ChefHat } from 'lucide-react';
import type { PairingDetail } from '../../hooks/useIngredientDetails';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import { useFlavorStore } from '../../store/flavorStore';
import { getIngredientImageUrl } from '../../utils/ingredientImage';

gsap.registerPlugin(useGSAP);

interface Props {
  detail: PairingDetail;
  index: number;
  onFindRecipes?: (ingredientName: string) => void;
}

export function PairingCard({ detail, index, onFindRecipes }: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const selectIngredient = useFlavorStore((s) => s.selectIngredient);
  const [imgError, setImgError] = useState(false);

  const { ingredient, pairing, sharedCompounds, topCuisine } = detail;
  const imageUrl = getIngredientImageUrl(ingredient.name);
  const color = groupColor(getFoodGroup(ingredient.category).groupId);

  // Stagger entrance
  useGSAP(() => {
    if (!cardRef.current) return;
    gsap.from(cardRef.current, {
      y: 40,
      opacity: 0,
      ease: 'back.out(1.7)',
      duration: 0.4,
      delay: index * 0.08,
    });
  }, { scope: cardRef });

  const handleMouseEnter = () => {
    if (!cardRef.current) return;
    gsap.to(cardRef.current, {
      scale: 1.02,
      ease: 'power2.out',
      duration: 0.2,
    });
  };

  const handleMouseLeave = () => {
    if (!cardRef.current) return;
    gsap.to(cardRef.current, {
      scale: 1,
      ease: 'power2.out',
      duration: 0.2,
    });
  };

  return (
    <div
      ref={cardRef}
      className="flex items-center gap-3 p-2.5 bg-[var(--bg)] border border-[var(--border-light)] hover:border-[var(--border)] rounded-lg cursor-pointer transition-colors"
      onClick={() => selectIngredient(ingredient.id)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Image */}
      <div className="w-[50px] h-[50px] overflow-hidden shrink-0 border border-[var(--border-light)] rounded-md">
        {!imgError ? (
          <img
            src={imageUrl}
            alt={ingredient.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-lg font-bold"
            style={{ backgroundColor: '#f3f4f6', color: '#1a1a1a' }}
          >
            {ingredient.name[0]?.toUpperCase()}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-[var(--fg)] truncate flex items-center gap-1.5">
          {ingredient.name}
          {pairing.traditionalScore != null && pairing.traditionalScore >= 0.7 && (
            <span className="px-1.5 py-0.5 text-[9px] font-semibold rounded bg-amber-100 text-amber-700">Classic</span>
          )}
        </div>

        {/* Overlap score bar */}
        <div className="mt-1 h-1 w-full bg-[var(--border-light)] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.round(pairing.overlapScore * 100)}%`,
              backgroundColor: '#e5e7eb',
            }}
          />
        </div>

        {/* Shared compounds + cuisine */}
        <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[var(--fg-muted)]">
          <span>{sharedCompounds.length} shared</span>
          {topCuisine && (
            <>
              <span className="text-[var(--fg-dim)]">&middot;</span>
              <span>{topCuisine}</span>
            </>
          )}
        </div>
      </div>

      {/* Recipe button */}
      {onFindRecipes && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onFindRecipes(ingredient.name);
          }}
          className="shrink-0 w-8 h-8 flex items-center justify-center rounded-md text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors"
          title={`Find recipes with ${ingredient.name}`}
        >
          <ChefHat size={14} />
        </button>
      )}
    </div>
  );
}
