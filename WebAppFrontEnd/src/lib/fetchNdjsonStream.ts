/**
 * Fetches a URL and consumes the response as NDJSON (newline-delimited JSON),
 * calling the event handler for each parsed line.
 *
 * @param url - Request URL
 * @param options - Fetch options (method, headers, body, etc.)
 * @param onEvent - Called for each successfully parsed event; may throw to abort
 */
export async function fetchNdjsonStream<T>(
  url: string,
  options: RequestInit,
  onEvent: (event: T) => void,
): Promise<void> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const cid = res.headers.get("x-correlation-id");
    throw new Error(
      `${res.status} ${res.statusText}${cid ? ` [id:${cid}]` : ""}`,
    );
  }
  if (!res.body) {
    throw new Error(`${res.status} ${res.statusText} (empty body)`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          onEvent(JSON.parse(line) as T);
        } catch (e) {
          /* Only skip lines that are not valid JSON; validation errors must propagate. */
          if (e instanceof SyntaxError) continue;
          throw e;
        }
      }
    }
    if (buffer.trim()) {
      try {
        onEvent(JSON.parse(buffer) as T);
      } catch (e) {
        if (e instanceof SyntaxError) {
          throw new Error(
            "NDJSON stream ended before a complete line (connection closed or truncated response).",
            { cause: e },
          );
        }
        throw e;
      }
    }
  } finally {
    reader.releaseLock();
  }
}
