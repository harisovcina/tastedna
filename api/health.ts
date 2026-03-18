import type { VercelRequest, VercelResponse } from '@vercel/node';
import { loadDatabase } from './_db';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  const db = loadDatabase();
  res.json({
    ok: true,
    ingredients: db.ingredients.length,
    compounds: db.compounds.length,
    pairings: db.pairings.length,
  });
}
