/**
 * Username generation utilities
 */

import sql from '../db/connection.js';

/**
 * Generate a username from first name with collision handling
 *
 * Strategy:
 * 1. Try lowercase first name (e.g., "sarah")
 * 2. If taken, try firstname + random 3-digit number (e.g., "sarah427")
 * 3. Retry up to 10 times with different random numbers
 * 4. If all fail, use UUID suffix
 */
export async function generateUsername(firstName: string): Promise<string> {
  // Normalize: lowercase, remove special characters, trim
  const normalized = firstName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .substring(0, 50);

  if (!normalized) {
    throw new Error('Invalid first name for username generation');
  }

  // Try base username first
  const baseUsername = normalized;
  const isAvailable = await isUsernameAvailable(baseUsername);

  if (isAvailable) {
    return baseUsername;
  }

  // Try with random 3-digit numbers (up to 10 attempts)
  for (let i = 0; i < 10; i++) {
    const randomSuffix = Math.floor(100 + Math.random() * 900); // 100-999
    const candidateUsername = `${baseUsername}${randomSuffix}`;

    const available = await isUsernameAvailable(candidateUsername);
    if (available) {
      return candidateUsername;
    }
  }

  // Fallback: use UUID suffix (guaranteed unique)
  const uuid = crypto.randomUUID().split('-')[0]; // First 8 chars of UUID
  return `${baseUsername}_${uuid}`;
}

/**
 * Check if a username is available
 */
async function isUsernameAvailable(username: string): Promise<boolean> {
  const result = await sql`
    SELECT COUNT(*) as count
    FROM users
    WHERE username = ${username}
  `;

  return Number(result[0].count) === 0;
}

/**
 * Validate username format
 * - 3-50 characters
 * - Lowercase letters, numbers, underscores only
 * - Must start with a letter
 */
export function isValidUsername(username: string): boolean {
  const usernameRegex = /^[a-z][a-z0-9_]{2,49}$/;
  return usernameRegex.test(username);
}
