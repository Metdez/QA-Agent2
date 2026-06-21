import { config } from "@/lib/config";

const MICROSOFT_BASE_URL =
  "https://login.microsoftonline.com/" + config.NEXT_PUBLIC_MICROSOFT_TENANT_ID;

export const fetchTokens = async (
  authorization_code: string,
  redirectUri: string,
): Promise<{
  access_token: string;
  refresh_token: string;
  expires_in: number;
}> => {
  const params = new URLSearchParams({
    client_id: config.NEXT_PUBLIC_MICROSOFT_CLIENT_ID,
    grant_type: "authorization_code",
    code: authorization_code,
    redirect_uri: redirectUri,
    client_secret: config.MICROSOFT_CLIENT_SECRET,
  });

  const response = await fetch(`${MICROSOFT_BASE_URL}/oauth2/v2.0/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    throw new Error("Failed to fetch Microsoft access token");
  }

  const { access_token, refresh_token, expires_in } = await response.json();
  return { access_token, refresh_token, expires_in };
};
