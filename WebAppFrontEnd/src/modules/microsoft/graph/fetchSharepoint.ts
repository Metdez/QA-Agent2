/**
 * Base fetch function for Microsoft Graph API calls.
 */
export async function fetchSharepoint<T>(
  endpoint: string,
  token: string,
  accept = "application/json",
): Promise<T> {
  const response = await fetch("https://graph.microsoft.com/v1.0" + endpoint, {
    headers: { Authorization: `Bearer ${token}`, Accept: accept },
    cache: "no-store",
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(text || `Fetch failed (${response.status})`);
  }
  return response.json();
}
