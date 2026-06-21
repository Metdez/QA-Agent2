import { authorizeUser } from "@/lib/auth";
import { requestContextFromHeaders, runWithRequestContext } from "@/lib/logs";
import {
  runCompareWorkflow,
  type CompareStreamEvent,
} from "@/modules/compare/server/runCompareWorkflow";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

import { getLocale } from "next-intl/server";
import { paramsSchema } from "../paramsSchema";

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

const bodySchema = z.object({
  documentVersionIdsView1: z.array(z.uuid()),
  documentVersionIdsView2: z.array(z.uuid()),
  query: z.string().min(1),
  conversationHistory: z.array(messageSchema).optional().default([]),
});

export type CompareStreamEventType = CompareStreamEvent;

/** SSE handler - a helper can be written later */
export const POST = async (
  request: Request,
  context: { params: Promise<{ orgId: string; projectId: string }> },
) => {
  const { orgId, projectId } = parseUserInput(
    paramsSchema,
    await context.params,
  );
  await authorizeUser(orgId);
  const locale = await getLocale();

  let body: z.infer<typeof bodySchema>;
  try {
    body = parseUserInput(bodySchema, await request.json());
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 },
    );
  }

  return runWithRequestContext(
    requestContextFromHeaders(request.headers),
    () => {
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const encoder = new TextEncoder();
          const workflowGenerator = runCompareWorkflow({
            orgId,
            projectId,
            locale,
            ...body,
          });

          try {
            for await (const event of workflowGenerator) {
              controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
            }
          } catch (err) {
            controller.enqueue(
              encoder.encode(
                JSON.stringify({
                  type: "error",
                  message: err instanceof Error ? err.message : String(err),
                }) + "\n",
              ),
            );
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "application/x-ndjson",
          "Cache-Control": "no-store",
        },
      });
    },
  );
};
