import { wait } from "@/utils/wait";
import { AUTODESK_BASE_URL } from "../const/autodesk_base_url";

export { getAutodesk, postAutodesk, fetchAutodeskWithRateLimitRetry };

/** Parse Retry-After header: seconds (integer) or HTTP-date. Returns wait time in ms. */
function parseRetryAfter(value: string | null): number {
  if (!value) return 60_000;
  const n = parseInt(value, 10);
  if (!Number.isNaN(n) && n >= 0) return n * 1000;
  const date = Date.parse(value);
  if (!Number.isNaN(date)) {
    const ms = date - Date.now();
    return Math.max(1000, ms);
  }
  return 60_000;
}

const RATE_LIMIT_STATUS = 429;
const MAX_RATE_LIMIT_RETRIES = 5;

async function fetchAutodeskWithRateLimitRetry(
  endpoint: string,
  init: RequestInit,
): Promise<Response> {
  let lastRes: Response | null = null;

  for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt++) {
    const response = await fetch(`${AUTODESK_BASE_URL}${endpoint}`, {
      ...init,
      cache: "no-store",
    });

    if (response.status !== RATE_LIMIT_STATUS) return response;
    lastRes = response;

    const retryAfter = response.headers.get("retry-after");
    const waitMs = parseRetryAfter(retryAfter);

    await wait(waitMs);
  }

  return lastRes!;
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(text || `Fetch failed (${response.status})`);
  }
  return response.json();
}

async function getAutodesk<T>(
  endpoint: string,
  token: string,
  accept = "application/json",
): Promise<T> {
  const response = await fetchAutodeskWithRateLimitRetry(endpoint, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}`, Accept: accept },
  });
  return handleResponse<T>(response);
}

async function postAutodesk<T>(
  endpoint: string,
  token: string,
  body: string,
  contentType = "application/json",
): Promise<T> {
  const response = await fetchAutodeskWithRateLimitRetry(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": contentType,
    },
    body,
  });
  return handleResponse<T>(response);
}
