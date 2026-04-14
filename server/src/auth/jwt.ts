/**
 * JWT utilities for authentication
 */

import jwt from 'jsonwebtoken';
import type { Response } from 'express';
import type { JWTPayload } from './types.js';

export type { JWTPayload };

const JWT_SECRET = process.env.JWT_SECRET!;
const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'tastedna_session';
const NODE_ENV = process.env.NODE_ENV || 'development';

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is not set');
}

/**
 * Sign a JWT token with user data
 */
export function signToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: '30d', // 30 day sessions
  });
}

/**
 * Verify and decode a JWT token
 */
export function verifyToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
    return decoded;
  } catch (error) {
    return null;
  }
}

/**
 * Set JWT token as HTTP-only cookie
 */
export function setTokenCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: NODE_ENV === 'production',
    sameSite: NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

/**
 * Clear the authentication cookie
 */
export function clearTokenCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: NODE_ENV === 'production',
    sameSite: NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
  });
}
