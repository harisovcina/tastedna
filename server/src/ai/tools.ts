import type Anthropic from '@anthropic-ai/sdk';

export const toolDefinitions: Anthropic.Tool[] = [
  {
    name: 'lookup_ingredient',
    description:
      'Look up an ingredient by name (fuzzy match). Returns id, name, category, foodGroup, flavorProfile, compoundCount, pairingCount, cuisines, and description.',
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
      'Get the top pairings for an ingredient by its ID. Returns pairing partners with overlap scores and connection types.',
    input_schema: {
      type: 'object' as const,
      properties: {
        ingredientId: { type: 'string', description: 'Ingredient ID (e.g. "ingr_42")' },
        limit: { type: 'number', description: 'Max results (default 10)' },
        sortBy: { type: 'string', enum: ['overlap', 'traditional'], description: 'Sort by overlap score or traditional/cultural score' },
      },
      required: ['ingredientId'],
    },
  },
  {
    name: 'compare_ingredients',
    description:
      'Compare two ingredients — shows their direct overlap, shared compounds, and shared pairing partners.',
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
      'Search ingredients by cuisine, flavor profile, category, or dietary restriction. Returns up to 10 matches.',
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
];
