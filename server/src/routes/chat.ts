import { Router } from 'express';
import type { Request, Response } from 'express';
import type { FlavorDatabase } from '../data/loader.js';
import { streamChatResponse } from '../ai/claude.js';
import { checkRateLimit, getUsage } from '../middleware/rateLimit.js';
import type { ChatRequest } from '../types.js';

export function createChatRouter(db: FlavorDatabase): Router {
  const router = Router();

  router.post('/chat', (req: Request, res: Response) => {
    console.log('[chat] Request received');
    const { messages, sessionId, isPro } = req.body as ChatRequest;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'messages array required' });
      return;
    }
    if (!sessionId) {
      res.status(400).json({ error: 'sessionId required' });
      return;
    }

    // Rate limit check
    const { allowed, remaining } = checkRateLimit(sessionId, isPro);
    if (!allowed) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.write(`event: error\ndata: ${JSON.stringify({ code: 'RATE_LIMITED', message: 'Daily AI message limit reached. Upgrade to Pro for unlimited access.' })}\n\n`);
      res.end();
      return;
    }

    // SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Messages-Remaining', String(remaining));
    res.flushHeaders();

    streamChatResponse(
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
        console.log('[chat] Done');
        if (!res.writableEnded) {
          const usage = getUsage(sessionId);
          res.write(`event: done\ndata: ${JSON.stringify({ remaining: isPro ? null : usage.limit - usage.used })}\n\n`);
          res.end();
        }
      },
      (err) => {
        console.error('[chat] Error:', err);
        if (!res.writableEnded) {
          res.write(`event: error\ndata: ${JSON.stringify({ code: 'SERVER_ERROR', message: err })}\n\n`);
          res.end();
        }
      },
    ).catch((err) => {
      console.error('[chat] Unhandled error:', err);
      if (!res.writableEnded) {
        res.write(`event: error\ndata: ${JSON.stringify({ code: 'SERVER_ERROR', message: String(err) })}\n\n`);
        res.end();
      }
    });
  });

  return router;
}
