/**
 * Authentication routes — no Passport, just direct Google OAuth2
 */

import { Router } from 'express';
import sql from '../db/connection.js';
import { signToken, setTokenCookie, clearTokenCookie } from '../auth/jwt.js';
import { attachUser } from '../auth/middleware.js';
import { generateUsername } from '../auth/username.js';
import { authLimiter } from '../middleware/apiRateLimit.js';
import type { User } from '../auth/types.js';

// In dev, always use localhost so OAuth redirects come back to the local app
// regardless of what FRONTEND_URL is set to in server/.env (which may point at
// the prod Vercel origin for deployed Railway use).
const FRONTEND_URL = process.env.NODE_ENV === 'production'
  ? (process.env.FRONTEND_URL || 'https://tastedna.vercel.app')
  : 'http://localhost:3000';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const CALLBACK_URL = '/api/auth/google/callback';
// In production the browser hits Vercel (tastedna.vercel.app) and Vercel proxies
// /api/* to Railway. We must tell Google to redirect back to the Vercel origin
// (not Railway's host), so the session cookie lands on tastedna.vercel.app.
const PUBLIC_URL = process.env.PUBLIC_URL || FRONTEND_URL;
const REDIRECT_URI = `${PUBLIC_URL}${CALLBACK_URL}`;

export function createAuthRouter(): Router {
  const router = Router();

  const googleConfigured = GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID !== 'your_google_client_id_here';

  /**
   * GET /api/auth/google
   * Redirect to Google's OAuth consent screen
   */
  if (googleConfigured) {
    router.get('/auth/google', authLimiter, (_req, res) => {
      const params = new URLSearchParams({
        client_id: GOOGLE_CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        response_type: 'code',
        scope: 'openid email profile',
        access_type: 'offline',
        prompt: 'consent',
      });
      res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
    });

    /**
     * GET /api/auth/google/callback
     * Exchange code for tokens, create/find user, set JWT cookie
     */
    router.get('/auth/google/callback', async (req, res) => {
      const code = req.query.code as string;
      if (!code) {
        res.redirect(`${FRONTEND_URL}?auth=failed`);
        return;
      }

      try {
        // Exchange code for tokens
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code,
            client_id: GOOGLE_CLIENT_ID,
            client_secret: GOOGLE_CLIENT_SECRET,
            redirect_uri: REDIRECT_URI,
            grant_type: 'authorization_code',
          }),
        });
        const tokens = await tokenRes.json();

        if (!tokens.access_token) {
          console.error('[auth] Token exchange failed:', tokens);
          res.redirect(`${FRONTEND_URL}?auth=failed`);
          return;
        }

        // Fetch user info from Google
        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
          headers: { Authorization: `Bearer ${tokens.access_token}` },
        });
        const profile = await userInfoRes.json();

        const googleId = profile.id;
        const email = profile.email;
        const displayName = profile.name;
        const avatarUrl = profile.picture;
        const firstName = profile.given_name || displayName?.split(' ')[0] || 'user';

        if (!email) {
          res.redirect(`${FRONTEND_URL}?auth=failed`);
          return;
        }

        // Find or create user
        const existing = await sql`SELECT * FROM users WHERE google_id = ${googleId}`;
        let user: User;

        if (existing.length > 0) {
          user = existing[0] as User;
        } else {
          const username = await generateUsername(firstName);
          const created = await sql`
            INSERT INTO users (google_id, email, username, display_name, avatar_url)
            VALUES (${googleId}, ${email}, ${username}, ${displayName}, ${avatarUrl})
            RETURNING *
          `;
          user = created[0] as User;
          console.log(`[auth] New user created: @${username} (${email})`);
        }

        const token = signToken({ userId: user.id, email: user.email, username: user.username });
        setTokenCookie(res, token);
        console.log(`[auth] User authenticated: @${user.username}`);
        res.redirect(`${FRONTEND_URL}?auth=success`);
      } catch (error) {
        console.error('[auth] OAuth callback error:', error);
        res.redirect(`${FRONTEND_URL}?auth=failed`);
      }
    });
  }

  /**
   * GET /api/auth/me
   */
  router.get('/auth/me', attachUser, async (req, res) => {
    if (!req.jwtUser) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    try {
      const users = await sql`
        SELECT id, email, username, display_name, avatar_url, bio, banner_style, created_at, updated_at
        FROM users WHERE id = ${req.jwtUser.userId}
      `;

      if (users.length === 0) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const u = users[0];
      res.json({
        id: u.id,
        email: u.email,
        username: u.username,
        displayName: u.display_name,
        avatarUrl: u.avatar_url,
        bio: u.bio,
        bannerStyle: u.banner_style || 'amber',
        createdAt: u.created_at,
        updatedAt: u.updated_at,
      });
    } catch (error) {
      console.error('[auth] Error fetching user:', error);
      res.status(500).json({ error: 'Failed to fetch user data' });
    }
  });

  /**
   * PATCH /api/auth/me
   * Update profile fields (bio, banner_style)
   */
  router.patch('/auth/me', attachUser, async (req, res) => {
    if (!req.jwtUser) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const { bio, bannerStyle, username } = req.body;

    try {
      // Validate username if being changed
      if (username !== undefined) {
        if (!/^[a-z][a-z0-9_]{2,49}$/.test(username)) {
          res.status(400).json({ error: 'Username must be 3-50 characters, lowercase letters/numbers/underscores, starting with a letter' });
          return;
        }
        const existing = await sql`SELECT id FROM users WHERE username = ${username} AND id != ${req.jwtUser.userId}`;
        if (existing.length > 0) {
          res.status(409).json({ error: 'Username already taken' });
          return;
        }
      }

      // Single UPDATE with only changed fields
      await sql`
        UPDATE users SET
          username = COALESCE(${username ?? null}, username),
          bio = COALESCE(${bio ?? null}, bio),
          banner_style = COALESCE(${bannerStyle ?? null}, banner_style)
        WHERE id = ${req.jwtUser.userId}
      `;

      const users = await sql`
        SELECT id, email, username, display_name, avatar_url, bio, banner_style, created_at, updated_at
        FROM users WHERE id = ${req.jwtUser.userId}
      `;
      const u = users[0];

      // Re-sign JWT if username changed
      if (username !== undefined) {
        const token = signToken({ userId: u.id, email: u.email, username: u.username });
        setTokenCookie(res, token);
      }

      res.json({
        id: u.id,
        email: u.email,
        username: u.username,
        displayName: u.display_name,
        avatarUrl: u.avatar_url,
        bio: u.bio,
        bannerStyle: u.banner_style || 'amber',
        createdAt: u.created_at,
        updatedAt: u.updated_at,
      });
    } catch (error) {
      console.error('[auth] Error updating profile:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  });

  /**
   * POST /api/auth/logout
   */
  router.post('/auth/logout', (_req, res) => {
    clearTokenCookie(res);
    res.json({ success: true });
  });

  /**
   * GET /api/auth/dev-login
   * DEV ONLY: instant login as test user
   */
  router.get('/auth/dev-login', authLimiter, async (_req, res) => {
    if (process.env.NODE_ENV === 'production') {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    try {
      const testGoogleId = 'dev-test-user-123';
      const testEmail = 'test@tastedna.dev';
      const testUsername = 'testuser';

      const existing = await sql`SELECT * FROM users WHERE google_id = ${testGoogleId}`;
      let user: User;

      if (existing.length > 0) {
        user = existing[0] as User;
      } else {
        const created = await sql`
          INSERT INTO users (google_id, email, username, display_name, avatar_url)
          VALUES (${testGoogleId}, ${testEmail}, ${testUsername}, 'Test User',
                  'https://api.dicebear.com/7.x/avataaars/svg?seed=testuser')
          RETURNING *
        `;
        user = created[0] as User;
        console.log('[auth] [DEV] Created test user');
      }

      const token = signToken({ userId: user.id, email: user.email, username: user.username });
      setTokenCookie(res, token);
      console.log(`[auth] [DEV] Logged in as @${user.username}`);
      res.redirect(`${FRONTEND_URL}?auth=success`);
    } catch (error) {
      console.error('[auth] [DEV] Error:', error);
      res.status(500).json({ error: 'Failed to create test user' });
    }
  });

  return router;
}
