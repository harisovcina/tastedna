import { Router } from 'express';
import type { Request, Response } from 'express';
import type { FlavorDatabase } from '../data/loader.js';

export function createPairingsRouter(db: FlavorDatabase): Router {
  const router = Router();

  /** GET /api/pairings/:ingredientId — full pairings for one ingredient */
  router.get('/pairings/:ingredientId', (req: Request, res: Response) => {
    const { ingredientId } = req.params;
    const limit = Math.min(parseInt(String(req.query.limit) || '100'), 500);

    const pairings = db.pairingIndex.get(ingredientId);
    if (!pairings) {
      res.json([]);
      return;
    }

    const sorted = [...pairings]
      .sort((a, b) => b.overlapScore - a.overlapScore)
      .slice(0, limit);

    res.json(sorted);
  });

  /** GET /api/pairings/between?ids=id1,id2,id3 — pairings among a set of ingredients */
  router.get('/pairings/between', (req: Request, res: Response) => {
    const idsParam = req.query.ids as string;
    if (!idsParam) {
      res.json([]);
      return;
    }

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
  });

  return router;
}
