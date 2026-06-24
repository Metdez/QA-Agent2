import { getAutodeskBaseAuth } from "../const/autodesk_base_auth";
import { AUTODESK_BASE_URL } from "../const/autodesk_base_url";

const fetchTokens = async (code: string, redirect_uri: string) => {
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri,
  });

  const response = await fetch(`${AUTODESK_BASE_URL}/authentication/v2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${getAutodeskBaseAuth()}`,
    },
    body: params.toString(),
  });

  if (!response.ok) {
    throw new Error("Failed to fetch Autodesk access token");
  }

  const { access_token, refresh_token, expires_in } = await response.json();
  return { access_token, refresh_token, expires_in };
};

export { fetchTokens };
