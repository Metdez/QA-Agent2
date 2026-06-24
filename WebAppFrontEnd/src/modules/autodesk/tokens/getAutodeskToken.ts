import { getAccessToken } from "@/modules/integrations";
import {
  deleteAutodeskSession,
  getAutodeskSession,
  updateAutodeskSession,
} from "../db/queries/sessions";
import { refreshTokens } from "./refreshTokens";

/**
 * Retrieves a valid Autodesk access token for the given user.
 *
 * - Returns the current token from db if still valid.
 * - If expired, attempts to refresh and updates the DB.
 * - If refresh fails, deletes the session and returns null.
 *
 * @param userId db User ID
 * @returns Access token or null
 */
export async function getAutodeskToken(userId: string) {
  return getAccessToken(userId, {
    getSession: getAutodeskSession,
    refreshTokens,
    updateSession: updateAutodeskSession,
    deleteSession: deleteAutodeskSession,
    providerName: "Autodesk",
  });
}
