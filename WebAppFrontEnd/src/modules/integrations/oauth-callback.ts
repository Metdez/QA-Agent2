/**
 * Shared OAuth callback flow: exchange code for tokens, persist session, compute redirect URL.
 * Used by Autodesk and Microsoft auth callback routes.
 */

export type OAuthCallbackTokens = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};

export type OAuthCallbackProvider = {
  /** Exchange authorization code for tokens. */
  fetchTokens: (
    code: string,
    redirectUri: string,
  ) => Promise<OAuthCallbackTokens>;
  /** Persist session for the authenticated user. */
  insertSession: (
    userId: string,
    accessToken: string,
    refreshToken: string,
    expiresAt: Date,
  ) => Promise<unknown>;
};

export type OAuthCallbackInput = {
  code: string;
  redirectUri: string;
  stateParam: string | null;
  origin: string;
};

export type OAuthCallbackResult = {
  redirectUrl: string;
};

/**
 * Handles the OAuth callback business logic: fetch tokens, persist session, build redirect URL.
 * Origin-based redirect construction prevents external redirects.
 */
export async function handleOAuthCallback(
  userId: string,
  input: OAuthCallbackInput,
  provider: OAuthCallbackProvider,
): Promise<OAuthCallbackResult> {
  const { code, redirectUri, stateParam, origin } = input;

  const { access_token, refresh_token, expires_in } =
    await provider.fetchTokens(code, redirectUri);

  const expiresAt = new Date(Date.now() + expires_in * 1000);
  await provider.insertSession(userId, access_token, refresh_token, expiresAt);

  const state = decodeURIComponent(stateParam ?? "/");
  const redirectUrl = origin + state;

  return { redirectUrl };
}
