/**
 * Rate limiters for auth and blueprint routes using express-rate-limit
 */

import rateLimit from 'express-rate-limit';

/** Auth endpoints: 5 requests per 15 minutes per IP */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many auth requests, please try again later' },
});

/** Write operations (create/update/delete): 30 requests per hour per IP */
export const writeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many write requests, please try again later' },
});
