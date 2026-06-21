/**
 * Shared token expiration checks for OAuth sessions (Autodesk, Microsoft, etc.).
 * Sessions must have expiresAt (access token) and updatedAt (refresh inactivity).
 */

export type SessionWithExpiration = {
  expiresAt: Date;
  updatedAt: Date;
};

/** Returns true when the access token is expired or at expiry. */
export const isAccessTokenExpired = (session: { expiresAt: Date }): boolean =>
  new Date(session.expiresAt) <= new Date();

const DEFAULT_REFRESH_INACTIVITY_DAYS = 14;

/**
 * Returns true when the refresh token is considered expired due to inactivity
 * (no session update for the given number of days).
 */
export const isRefreshTokenExpired = (
  session: { updatedAt: Date },
  inactivityDays = DEFAULT_REFRESH_INACTIVITY_DAYS,
): boolean => {
  const now = new Date();
  const cutoff = new Date(now.getTime() - inactivityDays * 24 * 60 * 60 * 1000);
  return new Date(session.updatedAt) < cutoff;
};
