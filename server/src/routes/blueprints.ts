/**
 * Blueprint CRUD + social routes (comments, follows)
 */

import { Router } from 'express';
import sql from '../db/connection.js';
import { attachUser } from '../auth/middleware.js';
import { writeLimiter } from '../middleware/apiRateLimit.js';
import type { Request } from 'express';

/** Helper: get jwtUser or null */
function getUser(req: Request) {
  return req.jwtUser ?? null;
}

// In-memory per-(user, title) serialization for POST /blueprints so concurrent
// saves of the same name can't both see "no existing row" and both insert.
const saveLocks = new Map<string, Promise<unknown>>();
async function withSaveLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = saveLocks.get(key) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  const tracked = next.catch(() => {});
  saveLocks.set(key, tracked);
  try {
    return await next;
  } finally {
    if (saveLocks.get(key) === tracked) saveLocks.delete(key);
  }
}

export function createBlueprintRouter(): Router {
  const router = Router();

  // ─── Blueprints ───

  /**
   * POST /api/blueprints — create a blueprint
   */
  router.post('/blueprints', writeLimiter, attachUser, async (req, res) => {
    const user = getUser(req);
    if (!user) { res.status(401).json({ error: 'Auth required' }); return; }

    const { title, description, ingredientIds, isPublic, metadata } = req.body;

    if (!title || !ingredientIds?.length) {
      res.status(400).json({ error: 'title and ingredientIds required' });
      return;
    }
    if (title.length > 200) {
      res.status(400).json({ error: 'Title must be 200 characters or fewer' });
      return;
    }
    if (description && description.length > 2000) {
      res.status(400).json({ error: 'Description must be 2000 characters or fewer' });
      return;
    }

    const lockKey = `${user.userId}:${String(title).toLowerCase()}`;
    try {
      const result = await withSaveLock(lockKey, async () => {
        // Upsert by (user_id, lower(title)). The lock serializes concurrent
        // saves with the same name so two in-flight requests can't both see
        // "no existing row" and both insert.
        const existing = await sql`
          SELECT id FROM blueprints
          WHERE user_id = ${user.userId} AND lower(title) = lower(${title})
          LIMIT 1
        `;

        if (existing.length > 0) {
          const rows = await sql`
            UPDATE blueprints SET
              title = ${title},
              description = ${description || null},
              ingredient_ids = ${ingredientIds},
              is_public = ${isPublic ?? true},
              metadata = ${JSON.stringify(metadata || {})},
              updated_at = NOW()
            WHERE id = ${existing[0].id}
            RETURNING *
          `;
          return { status: 200, row: rows[0] };
        }

        const rows = await sql`
          INSERT INTO blueprints (user_id, title, description, ingredient_ids, is_public, metadata)
          VALUES (${user.userId}, ${title}, ${description || null}, ${ingredientIds}, ${isPublic ?? true}, ${JSON.stringify(metadata || {})})
          RETURNING *
        `;
        return { status: 201, row: rows[0] };
      });

      res.status(result.status).json(formatBlueprint(result.row));
    } catch (error) {
      console.error('[blueprints] Create error:', error);
      res.status(500).json({ error: 'Failed to create blueprint' });
    }
  });

  /**
   * GET /api/blueprints/mine — current user's blueprints
   */
  router.get('/blueprints/mine', attachUser, async (req, res) => {
    const user = getUser(req);
    if (!user) { res.status(401).json({ error: 'Auth required' }); return; }

    try {
      const rows = await sql`
        SELECT b.*, u.username, u.display_name, u.avatar_url,
               (SELECT COUNT(*) FROM comments c WHERE c.blueprint_id = b.id) as comment_count
        FROM blueprints b JOIN users u ON b.user_id = u.id
        WHERE b.user_id = ${user.userId}
        ORDER BY b.created_at DESC
      `;
      res.json(rows.map((r) => ({ ...formatBlueprintWithUser(r), commentCount: Number(r.comment_count) })));
    } catch (error) {
      console.error('[blueprints] List error:', error);
      res.status(500).json({ error: 'Failed to list blueprints' });
    }
  });

  /**
   * GET /api/blueprints/:id — public blueprint detail
   */
  router.get('/blueprints/:id', attachUser, async (req, res) => {
    try {
      const rows = await sql`
        SELECT b.*, u.username, u.display_name, u.avatar_url
        FROM blueprints b JOIN users u ON b.user_id = u.id
        WHERE b.id = ${req.params.id}
      `;
      if (rows.length === 0) { res.status(404).json({ error: 'Not found' }); return; }

      const bp = rows[0];
      const user = getUser(req);

      // Private blueprints only visible to owner
      if (!bp.is_public && (!user || user.userId !== bp.user_id)) {
        res.status(404).json({ error: 'Not found' });
        return;
      }

      // Increment view count (skip for owner)
      if (!user || user.userId !== bp.user_id) {
        await sql`UPDATE blueprints SET view_count = view_count + 1 WHERE id = ${req.params.id}`;
      }

      // Get comment count
      const commentCount = await sql`SELECT COUNT(*) as count FROM comments WHERE blueprint_id = ${req.params.id}`;

      const result = {
        ...formatBlueprintWithUser(bp),
        viewCount: (user && user.userId === bp.user_id) ? bp.view_count : bp.view_count + 1,
        commentCount: Number(commentCount[0].count),
      };
      res.json(result);
    } catch (error) {
      console.error('[blueprints] Get error:', error);
      res.status(500).json({ error: 'Failed to get blueprint' });
    }
  });

  /**
   * PATCH /api/blueprints/:id — update blueprint
   */
  router.patch('/blueprints/:id', writeLimiter, attachUser, async (req, res) => {
    const user = getUser(req);
    if (!user) { res.status(401).json({ error: 'Auth required' }); return; }

    const { title, description, ingredientIds, isPublic, metadata } = req.body;

    try {
      // Verify ownership
      const existing = await sql`SELECT user_id FROM blueprints WHERE id = ${req.params.id}`;
      if (existing.length === 0) { res.status(404).json({ error: 'Not found' }); return; }
      if (existing[0].user_id !== user.userId) { res.status(403).json({ error: 'Not yours' }); return; }

      const rows = await sql`
        UPDATE blueprints SET
          title = COALESCE(${title ?? null}, title),
          description = COALESCE(${description ?? null}, description),
          ingredient_ids = COALESCE(${ingredientIds ?? null}, ingredient_ids),
          is_public = COALESCE(${isPublic ?? null}, is_public),
          metadata = COALESCE(${metadata ? JSON.stringify(metadata) : null}, metadata)
        WHERE id = ${req.params.id}
        RETURNING *
      `;
      res.json(formatBlueprint(rows[0]));
    } catch (error) {
      console.error('[blueprints] Update error:', error);
      res.status(500).json({ error: 'Failed to update blueprint' });
    }
  });

  /**
   * DELETE /api/blueprints/:id
   */
  router.delete('/blueprints/:id', writeLimiter, attachUser, async (req, res) => {
    const user = getUser(req);
    if (!user) { res.status(401).json({ error: 'Auth required' }); return; }

    try {
      const existing = await sql`SELECT user_id FROM blueprints WHERE id = ${req.params.id}`;
      if (existing.length === 0) { res.status(404).json({ error: 'Not found' }); return; }
      if (existing[0].user_id !== user.userId) { res.status(403).json({ error: 'Not yours' }); return; }

      await sql`DELETE FROM blueprints WHERE id = ${req.params.id}`;
      res.json({ success: true });
    } catch (error) {
      console.error('[blueprints] Delete error:', error);
      res.status(500).json({ error: 'Failed to delete blueprint' });
    }
  });

  /**
   * POST /api/blueprints/:id/fork — fork a blueprint
   */
  router.post('/blueprints/:id/fork', writeLimiter, attachUser, async (req, res) => {
    const user = getUser(req);
    if (!user) { res.status(401).json({ error: 'Auth required' }); return; }

    try {
      const original = await sql`SELECT * FROM blueprints WHERE id = ${req.params.id} AND is_public = true`;
      if (original.length === 0) { res.status(404).json({ error: 'Not found' }); return; }

      const o = original[0];
      const rows = await sql`
        INSERT INTO blueprints (user_id, title, description, ingredient_ids, is_public, metadata, forked_from)
        VALUES (${user.userId}, ${o.title}, ${o.description}, ${o.ingredient_ids}, true, ${JSON.stringify(o.metadata || {})}, ${o.id})
        RETURNING *
      `;

      // Increment fork count on original
      await sql`UPDATE blueprints SET fork_count = fork_count + 1 WHERE id = ${req.params.id}`;

      res.status(201).json(formatBlueprint(rows[0]));
    } catch (error) {
      console.error('[blueprints] Fork error:', error);
      res.status(500).json({ error: 'Failed to fork blueprint' });
    }
  });

  // ─── Comments ───

  /**
   * GET /api/blueprints/:id/comments
   */
  router.get('/blueprints/:id/comments', async (req, res) => {
    try {
      const rows = await sql`
        SELECT c.*, u.username, u.display_name, u.avatar_url
        FROM comments c JOIN users u ON c.user_id = u.id
        WHERE c.blueprint_id = ${req.params.id}
        ORDER BY c.created_at ASC
      `;
      res.json(rows.map(r => ({
        id: r.id,
        body: r.body,
        createdAt: r.created_at,
        user: { username: r.username, displayName: r.display_name, avatarUrl: r.avatar_url },
      })));
    } catch (error) {
      console.error('[comments] List error:', error);
      res.status(500).json({ error: 'Failed to list comments' });
    }
  });

  /**
   * POST /api/blueprints/:id/comments
   */
  router.post('/blueprints/:id/comments', writeLimiter, attachUser, async (req, res) => {
    const user = getUser(req);
    if (!user) { res.status(401).json({ error: 'Auth required' }); return; }

    const { body } = req.body;
    if (!body?.trim()) { res.status(400).json({ error: 'body required' }); return; }
    if (body.trim().length > 1000) { res.status(400).json({ error: 'Comment must be 1000 characters or fewer' }); return; }

    try {
      // Verify blueprint exists
      const bp = await sql`SELECT id FROM blueprints WHERE id = ${req.params.id}`;
      if (bp.length === 0) { res.status(404).json({ error: 'Blueprint not found' }); return; }

      const rows = await sql`
        INSERT INTO comments (blueprint_id, user_id, body)
        VALUES (${req.params.id}, ${user.userId}, ${body.trim()})
        RETURNING *
      `;

      const userInfo = await sql`SELECT username, display_name, avatar_url FROM users WHERE id = ${user.userId}`;
      const c = rows[0];
      const u = userInfo[0];

      res.status(201).json({
        id: c.id,
        body: c.body,
        createdAt: c.created_at,
        user: { username: u.username, displayName: u.display_name, avatarUrl: u.avatar_url },
      });
    } catch (error) {
      console.error('[comments] Create error:', error);
      res.status(500).json({ error: 'Failed to create comment' });
    }
  });

  /**
   * PATCH /api/comments/:id — edit comment body
   */
  router.patch('/comments/:id', attachUser, async (req, res) => {
    const user = getUser(req);
    if (!user) { res.status(401).json({ error: 'Auth required' }); return; }

    const { body } = req.body;
    if (!body?.trim()) { res.status(400).json({ error: 'body required' }); return; }

    try {
      const existing = await sql`SELECT user_id FROM comments WHERE id = ${req.params.id}`;
      if (existing.length === 0) { res.status(404).json({ error: 'Not found' }); return; }
      if (existing[0].user_id !== user.userId) { res.status(403).json({ error: 'Not yours' }); return; }

      const rows = await sql`UPDATE comments SET body = ${body.trim()} WHERE id = ${req.params.id} RETURNING *`;
      const userInfo = await sql`SELECT username, display_name, avatar_url FROM users WHERE id = ${user.userId}`;
      const c = rows[0];
      const u = userInfo[0];

      res.json({
        id: c.id,
        body: c.body,
        createdAt: c.created_at,
        user: { username: u.username, displayName: u.display_name, avatarUrl: u.avatar_url },
      });
    } catch (error) {
      console.error('[comments] Edit error:', error);
      res.status(500).json({ error: 'Failed to edit comment' });
    }
  });

  /**
   * DELETE /api/comments/:id
   */
  router.delete('/comments/:id', attachUser, async (req, res) => {
    const user = getUser(req);
    if (!user) { res.status(401).json({ error: 'Auth required' }); return; }

    try {
      const existing = await sql`SELECT user_id FROM comments WHERE id = ${req.params.id}`;
      if (existing.length === 0) { res.status(404).json({ error: 'Not found' }); return; }
      if (existing[0].user_id !== user.userId) { res.status(403).json({ error: 'Not yours' }); return; }

      await sql`DELETE FROM comments WHERE id = ${req.params.id}`;
      res.json({ success: true });
    } catch (error) {
      console.error('[comments] Delete error:', error);
      res.status(500).json({ error: 'Failed to delete comment' });
    }
  });

  // ─── Follows ───

  /**
   * POST /api/users/:id/follow
   */
  router.post('/users/:id/follow', attachUser, async (req, res) => {
    const user = getUser(req);
    if (!user) { res.status(401).json({ error: 'Auth required' }); return; }
    if (user.userId === req.params.id) { res.status(400).json({ error: 'Cannot follow yourself' }); return; }

    try {
      // Verify target user exists
      const target = await sql`SELECT id FROM users WHERE id = ${req.params.id}`;
      if (target.length === 0) { res.status(404).json({ error: 'User not found' }); return; }

      await sql`
        INSERT INTO follows (follower_id, following_id) VALUES (${user.userId}, ${req.params.id})
        ON CONFLICT DO NOTHING
      `;
      res.json({ success: true });
    } catch (error) {
      console.error('[follows] Follow error:', error);
      res.status(500).json({ error: 'Failed to follow' });
    }
  });

  /**
   * DELETE /api/users/:id/follow
   */
  router.delete('/users/:id/follow', attachUser, async (req, res) => {
    const user = getUser(req);
    if (!user) { res.status(401).json({ error: 'Auth required' }); return; }

    try {
      await sql`DELETE FROM follows WHERE follower_id = ${user.userId} AND following_id = ${req.params.id}`;
      res.json({ success: true });
    } catch (error) {
      console.error('[follows] Unfollow error:', error);
      res.status(500).json({ error: 'Failed to unfollow' });
    }
  });

  /**
   * GET /api/users/:username/profile — public profile with blueprints + follow info
   */
  router.get('/users/:username/profile', attachUser, async (req, res) => {
    try {
      const users = await sql`SELECT id, username, display_name, avatar_url, bio, banner_style, created_at FROM users WHERE username = ${req.params.username}`;
      if (users.length === 0) { res.status(404).json({ error: 'User not found' }); return; }

      const u = users[0];

      // Get public blueprints with comment counts
      const blueprints = await sql`
        SELECT b.*,
               (SELECT COUNT(*) FROM comments c WHERE c.blueprint_id = b.id) as comment_count
        FROM blueprints b
        WHERE b.user_id = ${u.id} AND b.is_public = true
        ORDER BY b.created_at DESC
      `;

      // Get follower/following counts
      const followers = await sql`SELECT COUNT(*) as count FROM follows WHERE following_id = ${u.id}`;
      const following = await sql`SELECT COUNT(*) as count FROM follows WHERE follower_id = ${u.id}`;

      // Check if current user follows this profile
      const currentUser = getUser(req);
      let isFollowing = false;
      if (currentUser) {
        const check = await sql`SELECT 1 FROM follows WHERE follower_id = ${currentUser.userId} AND following_id = ${u.id}`;
        isFollowing = check.length > 0;
      }

      res.json({
        id: u.id,
        username: u.username,
        displayName: u.display_name,
        avatarUrl: u.avatar_url,
        bio: u.bio,
        bannerStyle: u.banner_style || 'amber',
        createdAt: u.created_at,
        followerCount: Number(followers[0].count),
        followingCount: Number(following[0].count),
        isFollowing,
        blueprints: blueprints.map((r) => ({ ...formatBlueprint(r), commentCount: Number(r.comment_count) })),
      });
    } catch (error) {
      console.error('[users] Profile error:', error);
      res.status(500).json({ error: 'Failed to get profile' });
    }
  });

  return router;
}

// ─── Formatters ───

function formatBlueprint(row: Record<string, any>) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    ingredientIds: row.ingredient_ids,
    isPublic: row.is_public,
    forkedFrom: row.forked_from,
    forkCount: row.fork_count,
    viewCount: row.view_count,
    metadata: row.metadata || {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatBlueprintWithUser(row: Record<string, any>) {
  return {
    ...formatBlueprint(row),
    user: {
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
    },
  };
}
