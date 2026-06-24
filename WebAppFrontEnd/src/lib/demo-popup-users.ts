/** Demo accounts that always see EULA + welcome-new-release popups (each browser session for EULA). */
const DEMO_ALWAYS_POPUP_EMAILS = new Set([
  "demo@enlaye.com",
  "coding@enlaye.com",
]);

export const DEMO_SESSION_EULA_ACK_COOKIE = "enlaye_demo_eula_ack";

export const isDemoAlwaysPopupEmail = (
  email: string | null | undefined,
): boolean => {
  if (!email) return false;
  return DEMO_ALWAYS_POPUP_EMAILS.has(email.trim().toLowerCase());
};
