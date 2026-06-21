import "server-only";

import pino from "pino";
import {
  getCorrelationId,
  getOrgId,
  getProjectId,
  getUserId,
} from "./request-context";

export { serverLogger };

const serverLogger = pino(
  {
    level: process.env.LOG_LEVEL ?? "info",
    messageKey: "message",
    formatters: {
      level: (label: string) => ({ level: label }),
    },
    base: {
      service: "web-app",
      env: process.env.NODE_ENV,
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    mixin: () => {
      const ctx: Record<string, string> = {};
      const cid = getCorrelationId();
      if (cid) ctx.correlationId = cid;
      const uid = getUserId();
      if (uid) ctx.userId = uid;
      const org = getOrgId();
      if (org) ctx.orgId = org;
      const prj = getProjectId();
      if (prj) ctx.projectId = prj;
      return ctx;
    },
  },
  process.env.NODE_ENV !== "production"
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- dev-only; keeps pino-pretty out of the prod bundle/runtime
      require("pino-pretty")({
        colorize: true,
        ignore: "pid,hostname",
        messageKey: "message",
      })
    : undefined,
);
