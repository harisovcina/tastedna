import type Anthropic from '@anthropic-ai/sdk';

export const toolDefinitions: Anthropic.Tool[] = [
  {
    name: 'lookup_ingredient',
    description:
      'Look up an ingredient by name (fuzzy match). Returns id, name, category, foodGroup, flavorProfile, compoundCount, pairingCount, cuisines, description, and recipe popularity data (how many recipes it appears in, its popularity rank among 936 ingredients).',
    input_schema: {
      type: 'object' as const,
      properties: {
        name: { type: 'string', description: 'Ingredient name to look up (e.g. "tomato", "dark chocolate")' },
      },
      required: ['name'],
    },
  },
  {
    name: 'get_top_pairings',
    description:
      'Get the top pairings for an ingredient by its ID. Returns pairing partners with overlap scores, recipe co-occurrence data (how many recipes contain both ingredients, PMI score), connection types, and source (compound-based or recipe-backed).',
    input_schema: {
      type: 'object' as const,
      properties: {
        ingredientId: { type: 'string', description: 'Ingredient ID (e.g. "ingr_42")' },
        limit: { type: 'number', description: 'Max results (default 10)' },
        sortBy: {
          type: 'string',
          enum: ['culinary', 'overlap', 'recipe', 'surprising'],
          description: 'Sort by: "culinary" (unified score, default), "overlap" (compound similarity), "recipe" (recipe co-occurrence count), "surprising" (high overlap + low recipe evidence — undiscovered gems)',
        },
      },
      required: ['ingredientId'],
    },
  },
  {
    name: 'compare_ingredients',
    description:
      'Compare two ingredients — shows their direct overlap, shared compounds, shared pairing partners, recipe co-occurrence data (how often they appear together in recipes), and whether this is a compound-backed or recipe-backed pairing.',
    input_schema: {
      type: 'object' as const,
      properties: {
        idA: { type: 'string', description: 'First ingredient ID' },
        idB: { type: 'string', description: 'Second ingredient ID' },
      },
      required: ['idA', 'idB'],
    },
  },
  {
    name: 'find_bridges',
    description:
      'Find bridge ingredients that connect two ingredients through shared flavor compounds. Returns up to 5 bridges.',
    input_schema: {
      type: 'object' as const,
      properties: {
        idA: { type: 'string', description: 'First ingredient ID' },
        idB: { type: 'string', description: 'Second ingredient ID' },
      },
      required: ['idA', 'idB'],
    },
  },
  {
    name: 'search_by_criteria',
    description:
      'Search ingredients by cuisine, flavor profile, category, or dietary restriction. Returns up to 10 matches with recipe popularity data.',
    input_schema: {
      type: 'object' as const,
      properties: {
        cuisine: { type: 'string', description: 'Cuisine filter (e.g. "Italian", "Japanese")' },
        flavor: { type: 'string', description: 'Flavor profile filter (e.g. "sweet", "umami", "smoky")' },
        category: { type: 'string', description: 'Category or food group filter (e.g. "fruit", "dairy", "spice")' },
        dietary: { type: 'string', description: 'Dietary restriction (e.g. "vegan", "gluten-free", "dairy-free")' },
      },
    },
  },
  {
    name: 'get_compound_info',
    description:
      'Get information about a specific flavor compound by name or ID. Returns its flavor notes and how many ingredients contain it.',
    input_schema: {
      type: 'object' as const,
      properties: {
        nameOrId: { type: 'string', description: 'Compound name or ID (e.g. "linalool", "vanillin")' },
      },
      required: ['nameOrId'],
    },
  },
  {
    name: 'discover_mysteries',
    description:
      'Find the most interesting "culinary mysteries" — pairings where recipe evidence is strong but compound overlap is weak. These are pairings that WORK in practice but chemistry alone cannot explain. Use this to find pairings driven by textural contrast, flavor balance, umami synergy, Maillard bridging, or cultural wisdom. Returns pairs sorted by the gap between recipe evidence and compound overlap.',
    input_schema: {
      type: 'object' as const,
      properties: {
        ingredientId: { type: 'string', description: 'Optional: limit to mysteries involving this ingredient. If omitted, returns global mysteries.' },
        limit: { type: 'number', description: 'Max results (default 10)' },
      },
    },
  },
];
