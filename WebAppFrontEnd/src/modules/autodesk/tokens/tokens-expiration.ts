import { autodeskSession } from "@/db";
import {
  isAccessTokenExpired,
  isRefreshTokenExpired,
} from "@/modules/integrations/token-expiration";
import { InferSelectModel } from "drizzle-orm";
import { AUTODESK_BASE_URL } from "../const/autodesk_base_url";

export type AutodeskSession = InferSelectModel<typeof autodeskSession>;

export { isAccessTokenExpired, isRefreshTokenExpired };

const CLIENT_ID = process.env.NEXT_PUBLIC_AUTODESK_CLIENT_ID;
if (!CLIENT_ID) throw new Error("Autodesk client ID is not set");

export const generateAuthUrl = (state: string): string => {
  const params = new URLSearchParams({
    client_id: CLIENT_ID,

    scope: "data:read data:write account:read",

    redirect_uri: `${window.location.origin}/auth/autodesk/callback`,
    response_type: "code",
    response_mode: "query",
    state,
  });
  return `${AUTODESK_BASE_URL}/authentication/v2/authorize?${params.toString()}`;
};
