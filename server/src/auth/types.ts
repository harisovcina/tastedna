/**
 * Shared auth types
 */

/** User record from database */
export interface User {
  id: string;
  google_id: string;
  email: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  banner_style: string | null;
  created_at: Date;
  updated_at: Date;
}

/** Payload stored in JWT token */
export interface JWTPayload {
  userId: string;
  email: string;
  username: string;
}
