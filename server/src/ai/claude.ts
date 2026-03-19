import Anthropic from '@anthropic-ai/sdk';
import type { FlavorDatabase } from '../data/loader.js';
import { SYSTEM_PROMPT } from './systemPrompt.js';
import { toolDefinitions } from './tools.js';
import { executeToolCall } from './toolHandlers.js';
import type { ChatMessage } from '../types.js';

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.error('[claude] WARNING: ANTHROPIC_API_KEY is not set! AI chat will not work.');
} else {
  console.log('[claude] API key loaded (' + apiKey.slice(0, 10) + '...)');
}

const client = new Anthropic({ apiKey: apiKey || '' });

const MAX_TOOL_ROUNDS = 5;

export async function streamChatResponse(
  db: FlavorDatabase,
  messages: ChatMessage[],
  onToken: (text: string) => void,
  onToolUse: (toolName: string) => void,
  onDone: () => void,
  onError: (err: string) => void,
) {
  const trimmedMessages = messages.slice(-10);

  const anthropicMessages: Anthropic.MessageParam[] = trimmedMessages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  let toolRounds = 0;

  try {
    while (toolRounds < MAX_TOOL_ROUNDS) {

      console.log('[claude] Calling API (round ' + toolRounds + ')...');

      // Use non-streaming for tool rounds, streaming only for the final text response
      const response = await client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1500,
        system: SYSTEM_PROMPT,
        messages: anthropicMessages,
        tools: toolDefinitions,
      }, { timeout: 60000 });

      console.log('[claude] Response received, stop_reason:', response.stop_reason);

      // Emit text tokens (add paragraph break between tool rounds)
      for (const block of response.content) {
        if (block.type === 'text' && block.text) {
          const text = toolRounds > 0 ? '\n\n' + block.text : block.text;
          onToken(text);
        }
      }

      // If no tool use, we're done
      if (response.stop_reason !== 'tool_use') {
        break;
      }

      // Build assistant message
      const assistantContent: Anthropic.ContentBlockParam[] = response.content.map((block) => {
        if (block.type === 'text') {
          return { type: 'text' as const, text: block.text };
        }
        return {
          type: 'tool_use' as const,
          id: block.id,
          name: block.name,
          input: block.input as Record<string, unknown>,
        };
      });

      anthropicMessages.push({ role: 'assistant', content: assistantContent });

      // Execute tools
      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type === 'tool_use') {
          console.log('[claude] Executing tool:', block.name);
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
      console.log('[claude] Tool results added, starting round', toolRounds);
    }

    console.log('[claude] Done, calling onDone');
    onDone();
  } catch (err: unknown) {
    const raw = err instanceof Error ? err.message : String(err);
    console.error('[claude] Error:', raw);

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
