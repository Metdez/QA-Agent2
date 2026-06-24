/**
 * Generic "get valid access token" flow: return from session if valid,
 * else refresh and persist, or delete session and return null.
 * Used by Autodesk and Microsoft getToken.
 */

import { serverLogger } from "@/lib/logs";
import { isAccessTokenExpired } from "./token-expiration";

export type SessionForRefresh = {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
};

export type RefreshTokensResult = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
};

export type GetAccessTokenProvider = {
  getSession: (userId: string) => Promise<SessionForRefresh | null | undefined>;
  refreshTokens: (refreshToken: string) => Promise<RefreshTokensResult>;
  updateSession: (
    userId: string,
    accessToken: string,
    refreshToken: string,
    expiresAt: Date,
  ) => Promise<unknown>;
  deleteSession: (userId: string) => Promise<unknown>;
  providerName: string;
};

/**
 * Returns a valid access token for the user: from session if not expired,
 * otherwise refreshes and updates the session. On refresh failure, deletes session and returns null.
 */
export async function getAccessToken(
  userId: string,
  provider: GetAccessTokenProvider,
): Promise<string | null> {
  const session = await provider.getSession(userId);
  if (!session) return null;

  if (!isAccessTokenExpired(session)) {
    return session.accessToken;
  }

  try {
    const { access_token, refresh_token, expires_in } =
      await provider.refreshTokens(session.refreshToken);

    const newRefreshToken = refresh_token ?? session.refreshToken;
    const newExpiry = new Date(Date.now() + expires_in * 1000);

    await provider.updateSession(
      userId,
      access_token,
      newRefreshToken,
      newExpiry,
    );

    return access_token;
  } catch (error) {
    serverLogger.error(
      { err: error, provider: provider.providerName },
      "Error refreshing token",
    );
    await provider.deleteSession(userId);
    return null;
  }
}
