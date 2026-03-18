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

  const idsParam = req.query.ids as string;
  if (!idsParam) {
    res.json([]);
    return;
  }

  const db = loadDatabase();
  const ids = new Set(idsParam.split(','));
  const seen = new Set<string>();
  const results = [];

  for (const id of ids) {
    const pairings = db.pairingIndex.get(id) || [];
    for (const p of pairings) {
      const otherId = p.ingredientA === id ? p.ingredientB : p.ingredientA;
      if (!ids.has(otherId)) continue;
      const key = [p.ingredientA, p.ingredientB].sort().join('-');
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(p);
    }
  }

  res.json(results);
}
