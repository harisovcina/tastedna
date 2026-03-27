import type { VercelRequest, VercelResponse } from '@vercel/node';
import Anthropic from '@anthropic-ai/sdk';

export default async function handler(req: VercelRequest, res: VercelResponse) {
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

  const { ingredientNames } = req.body as { ingredientNames: string[] };
  if (!ingredientNames || !Array.isArray(ingredientNames) || ingredientNames.length < 1) {
    res.status(400).json({ error: 'ingredientNames array required' });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: 'AI service not configured' });
    return;
  }

  try {
    const client = new Anthropic({ apiKey });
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
}
