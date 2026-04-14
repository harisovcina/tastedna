/**
 * Authentication middleware
 */

import type { Request, Response, NextFunction } from 'express';
import { verifyToken, type JWTPayload } from './jwt.js';

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'tastedna_session';

/**
 * Extend Express Request with jwtUser for our cookie-based auth
 */
declare module 'express-serve-static-core' {
  interface Request {
    jwtUser?: JWTPayload;
  }
}

/**
 * Middleware to optionally attach user to request if authenticated
 * Does not block the request if user is not authenticated
 */
export function attachUser(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies[SESSION_COOKIE_NAME];

  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      req.jwtUser = payload;
    }
  }

  next();
}

/**
 * Middleware to require authentication
 * Returns 401 if user is not authenticated
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies[SESSION_COOKIE_NAME];

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  req.jwtUser = payload;
  next();
}
