import type { VercelRequest, VercelResponse } from '@vercel/node';
import { loadDatabase } from '../_db';

export default function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const { ingredientId } = req.query;
  const limit = Math.min(parseInt(String(req.query.limit) || '100'), 500);
  const db = loadDatabase();

  const pairings = db.pairingIndex.get(ingredientId as string);
  if (!pairings) {
    res.json([]);
    return;
  }

  const sorted = [...pairings]
    .sort((a, b) => b.overlapScore - a.overlapScore)
    .slice(0, limit);

  res.json(sorted);
}
