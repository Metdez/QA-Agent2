import {
  requestContextFromHeaders,
  runWithRequestContext,
  serverLogger,
} from "@/lib/logs";
import { NextRequest, NextResponse } from "next/server";

export {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  withErrorHandler,
};

/** Throwing a e.g. `new BadRequestError()` will be gracefully handled if the route handler is wrapped in `withErrorHandler`. */
class AppError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.name = "AppError";
    Error.captureStackTrace(this, this.constructor);
  }
}

class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404);
  }
}

class BadRequestError extends AppError {
  constructor(message = "Bad request") {
    super(message, 400);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized") {
    super(message, 401);
  }
}

class ForbiddenError extends AppError {
  constructor(message = "Forbidden") {
    super(message, 403);
  }
}

type JSON = string | number | boolean | null | JSON[] | { [key: string]: JSON };

/** Deeply transforms a type to its JSON-serialized form */
export type JSONed<T> = T extends { toJSON: () => infer K }
  ? JSONed<K>
  : T extends JSON
    ? T
    : T extends { [K in keyof T]: unknown }
      ? { [M in keyof T]: JSONed<T[M]> }
      : never;

/** Checks if a type will turn into another type after JSON serialization. */
type JSONCompatible<T> =
  | T
  | { toJSON: () => T }
  | { [K in keyof T]: JSONCompatible<T[K]> };

type RouteHandler<Response = unknown> = (
  req: NextRequest,
  context: { params: Promise<Record<string, string | string[] | unknown>> },
) => Promise<NextResponse<Response>>;

/** Gracefully handles `AppError`s, and enforces the body type.
 * It enforces that `T` is accurately what the client will receive after being JSONed.
 * @example const getResponse = () => ({ now: new Date() });

type Response = JSONed<ReturnType<typeof getResponse>>; // { now: string; } <- should be used in the frontend

withErrorHandler<Response>(async (req, context) => {
  return NextResponse.json(getResponse());
}); */
const withErrorHandler =
  <T extends JSON | void>(
    handler: RouteHandler<T extends void ? unknown : JSONCompatible<T>>,
  ): RouteHandler =>
  (req, context) => {
    const ctx = requestContextFromHeaders(req.headers);
    return runWithRequestContext(ctx, () =>
      handler(req, context)
        .then((response) => {
          serverLogger.info(
            {
              path: new URL(req.url).pathname,
              method: req.method,
              status: response.status,
            },
            "[API Request]",
          );
          return response;
        })
        .catch((error) => {
          const cidHeader = {
            ...(ctx.correlationId && { "x-correlation-id": ctx.correlationId }),
          };

          if (error instanceof AppError) {
            serverLogger.error(
              {
                err: error,
                statusCode: error.statusCode,
                path: new URL(req.url).pathname,
                method: req.method,
              },
              `[API Error] ${error.name}: ${error.message}`,
            );
            return NextResponse.json(
              { error: { message: error.message } },
              { status: error.statusCode, headers: cidHeader },
            );
          }

          serverLogger.error(
            { err: error, path: new URL(req.url).pathname, method: req.method },
            "[Unexpected API Error]",
          );
          return NextResponse.json(
            { error: { message: "Internal server error" } },
            { status: 500, headers: cidHeader },
          );
        }),
    );
  };
