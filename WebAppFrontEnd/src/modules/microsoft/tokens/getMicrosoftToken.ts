import { getAccessToken } from "@/modules/integrations";
import {
  deleteMicrosoftSession,
  getMicrosoftSession,
  updateMicrosoftSession,
} from "../queries/sessions/queries";
import { refreshTokens } from "./refreshTokens";

/**
 * Retrieves a valid Microsoft access token for the given user.
 *
 * - Returns the current token from db if still valid.
 * - If expired, attempts to refresh and updates the DB.
 * - If refresh fails, deletes the session and returns null.
 *
 * @param userId db User ID
 * @returns Access token or null
 */
export async function getMicrosoftToken(userId: string) {
  return getAccessToken(userId, {
    getSession: getMicrosoftSession,
    refreshTokens,
    updateSession: updateMicrosoftSession,
    deleteSession: deleteMicrosoftSession,
    providerName: "Microsoft",
  });
}
