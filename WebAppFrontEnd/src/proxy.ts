import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/api/webhooks/(.*)",
  "/api/cron/(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) await auth.protect();

  // Stamp a correlation ID on every request so it can be traced end-to-end:
  // forwarded on request headers (read by withErrorHandler -> AsyncLocalStorage)
  // and echoed on response headers (read by the client on failed fetches).
  // Only reuse an upstream ID if it is a valid UUID — prevents log poisoning via
  // client-controlled header values (M1).
  const UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const incomingCid = req.headers.get("x-correlation-id");
  const correlationId =
    incomingCid && UUID_RE.test(incomingCid)
      ? incomingCid
      : crypto.randomUUID();

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-correlation-id", correlationId);

  // Attach the authenticated user ID for log attribution. Always overwrite any
  // client-supplied value to prevent spoofing; omit it when unauthenticated.
  requestHeaders.delete("x-user-id");
  const { userId } = await auth();
  if (userId) requestHeaders.set("x-user-id", userId);

  // Extract org/project IDs from API route paths so every handler and stream
  // route can carry them in the log context without re-parsing the URL. The
  // project segment is optional so org-level routes (e.g. /api/orgs/x/users)
  // still capture the org. Always clear any client-supplied values first to
  // prevent spoofed attribution.
  requestHeaders.delete("x-org-id");
  requestHeaders.delete("x-project-id");
  const apiMatch = req.nextUrl.pathname.match(
    /^\/api\/orgs\/([^/]+)(?:\/projects\/([^/]+))?/,
  );
  if (apiMatch) {
    requestHeaders.set("x-org-id", apiMatch[1]);
    if (apiMatch[2]) requestHeaders.set("x-project-id", apiMatch[2]);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("x-correlation-id", correlationId);
  return response;
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|ph-capture|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
