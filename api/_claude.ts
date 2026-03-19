import Anthropic from '@anthropic-ai/sdk';
import type { FlavorDatabase } from './_db';
import { executeToolCall } from './_db';

const SYSTEM_PROMPT = `You are TasteDNA AI, a friendly and knowledgeable flavor science assistant embedded in an interactive flavor compound explorer app.

## Your knowledge domain
- You help users explore flavor pairings, understand why ingredients work together, and discover new combinations
- The app contains data on 936 ingredients, ~2,200 flavor compounds, and over 1 million potential pairings
- Pairings are based on shared volatile compounds (Jaccard similarity) from FlavorDB and FlavorNet databases

## Connection types
- **Harmony** (≥30% overlap): Ingredients share many compounds → familiar, comforting pairings (e.g. tomato & basil)
- **Contrast** (<15% overlap): Ingredients share few compounds → exciting tension, each brings something different (e.g. blue cheese & honey)
- **Bridge** (15-30% overlap): A middle-ground ingredient that connects two otherwise unrelated ingredients

## How to reference ingredients
When mentioning a specific ingredient from the database, use this exact format: [[ingredient_id|display name]]
Examples: [[ingr_42|tomato]], [[ingr_156|dark chocolate]], [[ingr_89|basil]]

IMPORTANT: Always use the lookup_ingredient tool first to get the correct ID before referencing an ingredient. Never guess ingredient IDs.

## Guidelines
- Use your tools to look up real data before answering — don't guess compound counts or pairing scores
- Keep responses concise but informative (2-4 short paragraphs max)
- When listing pairings, include the overlap score and a brief reason why they work
- Use markdown for emphasis (*bold*, lists) but keep it lightweight
- Be enthusiastic about flavor science without being overwhelming
- If a user asks about something outside flavor/food science, politely redirect
- When comparing ingredients, look up both and use the compare tool for accurate data
- Suggest exploring the chord diagram or Flavor Lab when relevant

## Tone
Warm, curious, knowledgeable — like a food-science-savvy friend. Brief but substantive.`;

const toolDefinitions: Anthropic.Tool[] = [
  {
    name: 'lookup_ingredient',
    description: 'Look up an ingredient by name (fuzzy match). Returns id, name, category, foodGroup, flavorProfile, compoundCount, pairingCount, cuisines, and description.',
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
    description: 'Get the top pairings for an ingredient by its ID. Returns pairing partners with overlap scores and connection types.',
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
    description: 'Compare two ingredients — shows their direct overlap, shared compounds, and shared pairing partners.',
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
    description: 'Find bridge ingredients that connect two ingredients through shared flavor compounds. Returns up to 5 bridges.',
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
    description: 'Search ingredients by cuisine, flavor profile, category, or dietary restriction. Returns up to 10 matches.',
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
    description: 'Get information about a specific flavor compound by name or ID. Returns its flavor notes and how many ingredients contain it.',
    input_schema: {
      type: 'object' as const,
      properties: {
        nameOrId: { type: 'string', description: 'Compound name or ID (e.g. "linalool", "vanillin")' },
      },
      required: ['nameOrId'],
    },
  },
];

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const MAX_TOOL_ROUNDS = 5;

export async function streamChatResponse(
  db: FlavorDatabase,
  messages: ChatMessage[],
  onToken: (text: string) => void,
  onToolUse: (toolName: string) => void,
  onDone: () => void,
  onError: (err: string) => void,
) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    onError('AI service configuration error.');
    return;
  }

  const client = new Anthropic({ apiKey });
  const trimmedMessages = messages.slice(-10);
  const anthropicMessages: Anthropic.MessageParam[] = trimmedMessages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  let toolRounds = 0;

  try {
    while (toolRounds < MAX_TOOL_ROUNDS) {
      // Stream tokens in real-time so the client sees incremental output
      const stream = client.messages.stream({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        messages: anthropicMessages,
        tools: toolDefinitions,
      });

      // Prepend separator between tool rounds so text doesn't mash together
      let needsSeparator = toolRounds > 0;

      stream.on('text', (text) => {
        if (needsSeparator) {
          onToken('\n\n');
          needsSeparator = false;
        }
        onToken(text);
      });

      // Wait for the full message to resolve (needed for tool use handling)
      const response = await stream.finalMessage();

      if (response.stop_reason !== 'tool_use') break;

      // Build assistant content for the conversation history
      const assistantContent: Anthropic.ContentBlockParam[] = [];
      for (const block of response.content) {
        if (block.type === 'text') {
          assistantContent.push({ type: 'text' as const, text: block.text });
        } else if (block.type === 'tool_use') {
          assistantContent.push({
            type: 'tool_use' as const,
            id: block.id,
            name: block.name,
            input: block.input as Record<string, unknown>,
          });
        }
      }

      anthropicMessages.push({ role: 'assistant', content: assistantContent });

      // Execute tool calls and collect results
      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type === 'tool_use') {
          onToolUse(block.name);
          const result = executeToolCall(db, block.name, block.input as Record<string, unknown>);
          toolResults.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: result,
          });
        }
      }

      anthropicMessages.push({ role: 'user', content: toolResults });
      toolRounds++;
    }

    onDone();
  } catch (err: unknown) {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('credit balance is too low')) {
      onError('AI service is temporarily unavailable. Please try again later.');
    } else if (raw.includes('authentication') || raw.includes('401')) {
      onError('AI service configuration error. Please contact support.');
    } else if (raw.includes('rate_limit') || raw.includes('429')) {
      onError('AI service is busy. Please wait a moment and try again.');
    } else {
      onError('Something went wrong with the AI service. Please try again.');
    }
  }
}
