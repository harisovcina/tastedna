import type { VercelRequest, VercelResponse } from '@vercel/node';
import { loadDatabase } from './_db';
import { streamChatResponse } from './_claude';

// In-memory rate limiting (resets on cold start, fine for testing)
const FREE_LIMIT = 5;
const sessions = new Map<string, { count: number; date: string }>();

function today(): string {
  return new Date().toDateString();
}

function checkRateLimit(sessionId: string, isPro: boolean): { allowed: boolean; remaining: number } {
  if (isPro) return { allowed: true, remaining: Infinity };
  const d = today();
  let entry = sessions.get(sessionId);
  if (!entry || entry.date !== d) {
    entry = { count: 0, date: d };
    sessions.set(sessionId, entry);
  }
  if (entry.count >= FREE_LIMIT) {
    return { allowed: false, remaining: 0 };
  }
  entry.count++;
  return { allowed: true, remaining: FREE_LIMIT - entry.count };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const { messages, sessionId, isPro } = req.body ?? {};

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'messages array required' });
    return;
  }
  if (!sessionId) {
    res.status(400).json({ error: 'sessionId required' });
    return;
  }

  const { allowed, remaining } = checkRateLimit(sessionId, isPro);

  // SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  if (!allowed) {
    res.write(`event: error\ndata: ${JSON.stringify({ code: 'RATE_LIMITED', message: 'Daily AI message limit reached. Upgrade to Pro for unlimited access.' })}\n\n`);
    res.end();
    return;
  }

  res.setHeader('X-Messages-Remaining', String(remaining));

  const db = loadDatabase();

  await streamChatResponse(
    db,
    messages,
    (token) => {
      if (!res.writableEnded) {
        res.write(`event: token\ndata: ${JSON.stringify(token)}\n\n`);
      }
    },
    (toolName) => {
      if (!res.writableEnded) {
        res.write(`event: tool_use\ndata: ${JSON.stringify(toolName)}\n\n`);
      }
    },
    () => {
      if (!res.writableEnded) {
        res.write(`event: done\ndata: ${JSON.stringify({ remaining: isPro ? null : remaining })}\n\n`);
        res.end();
      }
    },
    (err) => {
      if (!res.writableEnded) {
        res.write(`event: error\ndata: ${JSON.stringify({ code: 'SERVER_ERROR', message: err })}\n\n`);
        res.end();
      }
    },
  );
}
