import { API_BASE } from '../config';

/** Generate a creative blueprint title from ingredient names */
export async function generateBlueprintTitle(ingredientNames: string[]): Promise<string> {
  const res = await fetch(`${API_BASE}/api/generate-title`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ingredientNames }),
  });
  if (!res.ok) return '';
  const data = await res.json();
  return data.title || '';
}

interface StreamCallbacks {
  onToken: (token: string) => void;
  onToolUse: (toolName: string) => void;
  onDone: (remaining: number | null) => void;
  onError: (code: string, message: string) => void;
}

export function streamChat(
  messages: { role: 'user' | 'assistant'; content: string }[],
  sessionId: string,
  isPro: boolean,
  callbacks: StreamCallbacks,
  /** Optional context about Flavor Lab ingredients, injected as system context */
  labContext?: string,
): AbortController {
  const controller = new AbortController();

  (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, sessionId, isPro, ...(labContext ? { labContext } : {}) }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        callbacks.onError('NETWORK_ERROR', `HTTP ${res.status}`);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let eventType = '';
      let gotDone = false;

      const processLines = (lines: string[]) => {
        for (const line of lines) {
          if (line.startsWith('event: ')) {
            eventType = line.slice(7).trim();
          } else if (line.startsWith('data: ')) {
            const data = line.slice(6);
            try {
              const parsed = JSON.parse(data);
              switch (eventType) {
                case 'token':
                  callbacks.onToken(parsed as string);
                  break;
                case 'tool_use':
                  callbacks.onToolUse(parsed as string);
                  break;
                case 'done':
                  gotDone = true;
                  callbacks.onDone(parsed.remaining ?? null);
                  break;
                case 'error':
                  callbacks.onError(parsed.code, parsed.message);
                  break;
              }
            } catch { /* skip malformed lines */ }
            eventType = '';
          }
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        processLines(lines);
      }

      // Process any remaining buffer after stream ends
      if (buffer.trim()) {
        processLines(buffer.split('\n'));
      }

      // Safety fallback: if stream ended without a done event, notify anyway
      if (!gotDone) {
        callbacks.onDone(null);
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      callbacks.onError('NETWORK_ERROR', err instanceof Error ? err.message : 'Connection failed');
    }
  })();

  return controller;
}
