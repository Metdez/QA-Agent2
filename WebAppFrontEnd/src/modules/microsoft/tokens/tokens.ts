import { microsoftSession } from "@/db";
import { InferSelectModel } from "drizzle-orm";
import {
  isAccessTokenExpired,
  isRefreshTokenExpired,
} from "@/modules/integrations/token-expiration";

export type MicrosoftSession = InferSelectModel<typeof microsoftSession>;

export { isAccessTokenExpired, isRefreshTokenExpired };

const CLIENT_ID = process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID;
const TENANT_ID = process.env.NEXT_PUBLIC_MICROSOFT_TENANT_ID;

if (!CLIENT_ID || !TENANT_ID) {
  throw new Error("Microsoft client ID or tenant ID is not set");
}

const MICROSOFT_BASE_URL = "https://login.microsoftonline.com/" + TENANT_ID;

export const generateAuthUrl = (state: string): string => {
  const params = new URLSearchParams({
    client_id: CLIENT_ID,

    response_type: "code",
    response_mode: "query",
    scope: "offline_access Files.Read User.Read",

    redirect_uri: `${window.location.origin}/auth/microsoft/callback`,
    state,
  });

  return `${MICROSOFT_BASE_URL}/oauth2/v2.0/authorize?${params.toString()}`;
};
