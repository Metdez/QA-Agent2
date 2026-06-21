import { config } from "@/lib/config";

export const refreshTokens = async (
  refreshToken: string,
): Promise<{
  access_token: string;
  refresh_token: string;
  expires_in: number;
}> => {
  const MICROSOFT_BASE_URL =
    "https://login.microsoftonline.com/" +
    config.NEXT_PUBLIC_MICROSOFT_TENANT_ID;

  const params = new URLSearchParams({
    client_id: config.NEXT_PUBLIC_MICROSOFT_CLIENT_ID,
    client_secret: config.MICROSOFT_CLIENT_SECRET,
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });

  const response = await fetch(`${MICROSOFT_BASE_URL}/oauth2/v2.0/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    throw new Error("Failed to refresh Microsoft access token");
  }

  const { access_token, refresh_token, expires_in } = await response.json();
  return { access_token, refresh_token, expires_in };
};
