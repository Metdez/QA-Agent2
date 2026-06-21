import "server-only";
import { AsyncLocalStorage } from "async_hooks";

export {
  getCorrelationId,
  getOrgId,
  getProjectId,
  getUserId,
  requestContextFromHeaders,
  runWithRequestContext,
};

type RequestContext = {
  correlationId?: string;
  userId?: string;
  orgId?: string;
  projectId?: string;
};

const store = new AsyncLocalStorage<RequestContext>();

const runWithRequestContext = <T>(ctx: RequestContext, fn: () => T): T =>
  store.run(ctx, fn);

const getCorrelationId = () => store.getStore()?.correlationId ?? "";

const getUserId = (): string | undefined => store.getStore()?.userId;

const getOrgId = (): string | undefined => store.getStore()?.orgId;

const getProjectId = (): string | undefined => store.getStore()?.projectId;

const requestContextFromHeaders = (headers: Headers): RequestContext => ({
  correlationId: headers.get("x-correlation-id") ?? undefined,
  userId: headers.get("x-user-id") ?? undefined,
  orgId: headers.get("x-org-id") ?? undefined,
  projectId: headers.get("x-project-id") ?? undefined,
});
