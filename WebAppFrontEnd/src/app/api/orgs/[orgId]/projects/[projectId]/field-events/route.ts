import { FieldEvent } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { createFieldEvent } from "@/modules/fieldEvent/createFieldEvent";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import z from "zod/v4";
import { paramsSchema } from "../paramsSchema";

export { POST };
export type { CreateFieldEventPayload, CreateFieldEventResponse };

const accInputsSchema = z.object({
  issueTypes: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      isActive: z.boolean(),
      subtypes: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          isActive: z.boolean(),
        }),
      ),
    }),
  ),
  rootCauseCategories: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      isActive: z.boolean(),
      rootCauses: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          isActive: z.boolean(),
        }),
      ),
    }),
  ),
});

const createFieldEventBodySchema = z.object({
  userVoiceTranscript: z.string(),
  userNotes: z.string(),
  pictureUrls: z.array(z.string()),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
  accInputs: accInputsSchema.optional(),
});

type CreateFieldEventPayload = z.infer<typeof createFieldEventBodySchema>;
type CreateFieldEventResponse = JSONed<FieldEvent>;

const POST = withErrorHandler<CreateFieldEventResponse>(async (req, ctx) => {
  const { orgId, projectId } = parseUserInput(paramsSchema, await ctx.params);

  await authorizeUser(orgId);

  const body = parseUserInput(createFieldEventBodySchema, await req.json());

  const createdFieldEvent = await createFieldEvent({ orgId, projectId }, body);

  return NextResponse.json(createdFieldEvent);
});
