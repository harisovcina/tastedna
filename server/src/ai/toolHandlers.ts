import type { FlavorDatabase } from '../data/loader.js';
import {
  lookupIngredient,
  getTopPairings,
  compareIngredients,
  findBridges,
  searchByCriteria,
  getCompoundInfo,
  discoverMysteries,
} from '../data/queries.js';

export function executeToolCall(
  db: FlavorDatabase,
  toolName: string,
  input: Record<string, unknown>,
): string {
  switch (toolName) {
    case 'lookup_ingredient': {
      const ing = lookupIngredient(db, input.name as string);
      if (!ing) return JSON.stringify({ error: `No ingredient found matching "${input.name}"` });
      return JSON.stringify({
        id: ing.id,
        name: ing.name,
        category: ing.category,
        foodGroup: ing.foodGroup,
        flavorProfile: ing.flavorProfile,
        compoundCount: ing.compoundIds.length,
        pairingCount: ing.pairingCount,
        cuisines: ing.cuisines.slice(0, 8),
        description: ing.description,
        dietary: ing.dietary,
        recipePopularity: ing.recipePopularity,
      });
    }

    case 'get_top_pairings': {
      const results = getTopPairings(
        db,
        input.ingredientId as string,
        (input.limit as number) || 10,
        (input.sortBy as 'culinary' | 'overlap' | 'recipe' | 'surprising') || 'culinary',
      );
      return JSON.stringify(results);
    }

    case 'compare_ingredients': {
      const result = compareIngredients(db, input.idA as string, input.idB as string);
      if (!result) return JSON.stringify({ error: 'One or both ingredients not found' });
      return JSON.stringify(result);
    }

    case 'find_bridges': {
      const bridges = findBridges(db, input.idA as string, input.idB as string);
      return JSON.stringify(bridges);
    }

    case 'search_by_criteria': {
      const results = searchByCriteria(db, {
        cuisine: input.cuisine as string | undefined,
        flavor: input.flavor as string | undefined,
        category: input.category as string | undefined,
        dietary: input.dietary as string | undefined,
      });
      return JSON.stringify(results);
    }

    case 'get_compound_info': {
      const result = getCompoundInfo(db, input.nameOrId as string);
      if (!result) return JSON.stringify({ error: `No compound found matching "${input.nameOrId}"` });
      return JSON.stringify(result);
    }

    case 'discover_mysteries': {
      const result = discoverMysteries(
        db,
        input.ingredientId as string | undefined,
        (input.limit as number) || 10,
      );
      return JSON.stringify(result);
    }

    default:
      return JSON.stringify({ error: `Unknown tool: ${toolName}` });
  }
}
