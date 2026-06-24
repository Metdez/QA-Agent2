type NdjsonStreamEvent =
  | { type: "token"; content: string }
  | { type: "final"; session: unknown }
  | { type: "error"; content: string }
  | { type: "done" };

export type NdjsonStreamWriter = {
  writeToken: (content: string) => void;
};

const NDJSON_HEADERS = {
  "Content-Type": "application/x-ndjson; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
} as const;

/**
 * Returns a Next.js `Response` whose body is NDJSON lines consumed by the client
 * (`token` → `final` → `done`, or `error` → `done`). The `run` function performs
 * the work and may stream tokens via `writer.writeToken`.
 */
export function createNdjsonStreamResponse(options: {
  run: (writer: NdjsonStreamWriter) => Promise<unknown>;
  fallbackErrorMessage?: string;
}): Response {
  const { run, fallbackErrorMessage = "Stream failed" } = options;

  const stream = new TransformStream();
  const writer = stream.writable.getWriter();
  const encoder = new TextEncoder();

  /** Serialized so chunks are never interleaved (concurrent writes corrupt NDJSON lines). */
  const writeQueue = { chain: Promise.resolve<void>(undefined) };

  const writeEvent = async (event: NdjsonStreamEvent) => {
    await writer.write(encoder.encode(`${JSON.stringify(event)}\n`));
  };

  const ndjsonWriter: NdjsonStreamWriter = {
    writeToken: (content) => {
      writeQueue.chain = writeQueue.chain.then(() =>
        writeEvent({ type: "token", content }),
      );
    },
  };

  void (async () => {
    try {
      const session = await run(ndjsonWriter);
      await writeQueue.chain;
      /* JSON.stringify drops keys whose value is undefined; client schema requires `session`. */
      await writeEvent({ type: "final", session: session ?? null });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : fallbackErrorMessage;
      await writeQueue.chain.catch(() => {
        /* flush token queue; ignore write failures so we still emit error */
      });
      await writeEvent({ type: "error", content: message });
    } finally {
      await writeQueue.chain.catch(() => {});
      await writeEvent({ type: "done" });
      await writer.close();
    }
  })();

  return new Response(stream.readable, {
    headers: NDJSON_HEADERS,
  });
}
