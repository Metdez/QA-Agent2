import { getCorrelationId } from "@/lib/logs";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { Client, Middleware } from "openapi-fetch";
import type { paths } from "./api-definitions";
import { getBackendFetch } from "./shared";

export { getServerBackendFetch, getServerBackendToken };

// Forward the request's correlation ID to the Python backend so one ID spans
// the whole call. Server-only: it reads from AsyncLocalStorage, which exists
// only in the Node runtime — hence it lives here, not in the shared/client
// module (which is bundled for the browser).
const correlationMiddleware: Middleware = {
  async onRequest({ request }) {
    request.headers.set("x-correlation-id", getCorrelationId());
    return request;
  },
};

async function getServerBackendToken(): Promise<string> {
  const { sessionId } = await auth();

  if (!sessionId) {
    throw new Error("No active session");
  }

  const client = await clerkClient();
  const tokenObj = await client.sessions.getToken(sessionId);

  if (!tokenObj?.jwt) {
    throw new Error("Failed to obtain token");
  }

  return tokenObj.jwt;
}

async function getServerBackendFetch(): Promise<Client<paths>> {
  const token = await getServerBackendToken();

  const client = getBackendFetch(async () => token);
  client.use(correlationMiddleware);
  return client;
}
