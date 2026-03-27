import { Router } from 'express';
import type { Request, Response } from 'express';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || '' });

export function createGenerateTitleRouter(): Router {
  const router = Router();

  router.post('/generate-title', async (req: Request, res: Response) => {
    const { ingredientNames } = req.body as { ingredientNames: string[] };

    if (!ingredientNames || !Array.isArray(ingredientNames) || ingredientNames.length < 1) {
      res.status(400).json({ error: 'ingredientNames array required' });
      return;
    }

    try {
      const list = ingredientNames.join(', ');
      const response = await client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 60,
        messages: [
          {
            role: 'user',
            content: `You are a creative chef naming a flavor blueprint. Given these ingredients: ${list}

Generate ONE short, evocative title (2-5 words) for this combination. Think like a cookbook chapter title or a dish concept name. Be creative, poetic, or playful — not generic. No quotes, no explanation, just the title.`,
          },
        ],
      }, { timeout: 10000 });

      const text = response.content[0]?.type === 'text' ? response.content[0].text.trim() : '';
      res.json({ title: text });
    } catch (err) {
      console.error('[generate-title] Error:', err);
      res.status(500).json({ error: 'Failed to generate title' });
    }
  });

  return router;
}
