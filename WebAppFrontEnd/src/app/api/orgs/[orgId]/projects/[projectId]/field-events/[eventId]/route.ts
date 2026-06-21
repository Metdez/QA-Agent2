import { authorizeUser } from "@/lib/auth";
import { deleteFieldEvent } from "@/modules/fieldEvent/queries/queries";
import { updateFieldEvent } from "@/modules/fieldEvent/updateFieldEvent";
import { NotFoundError, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { getLocale } from "next-intl/server";
import { NextResponse } from "next/server";
import z from "zod/v4";
import { paramsSchema } from "../../paramsSchema";

export { DELETE, PUT };
export type { DeleteFieldEventResponse, SubmitFieldEventDraftPayload };

const submitFieldEventDraftBodySchema = z.object({
  title: z.string(),
  location: z.string().nullable(),
  dueDate: z.coerce.date().nullable(),
  description: z.string(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
  matchedPotentialRisk: z.string(),
  enlayeRiskClassification: z.string(),
  accIssueTypeId: z.string().nullable(),
  accRootCauseId: z.string().nullable(),
  accIssueSubtypeLabel: z.string().nullable(),
  accRootCauseLabel: z.string().nullable(),
  autodeskProjectId: z.string().nullable().optional(),
});

type SubmitFieldEventDraftPayload = z.infer<
  typeof submitFieldEventDraftBodySchema
>;

const schema = z.object({
  ...paramsSchema.shape,
  eventId: z.string(),
});

type DeleteFieldEventResponse = { success: boolean };

const DELETE = withErrorHandler<DeleteFieldEventResponse>(async (_req, ctx) => {
  const { orgId, projectId, eventId } = parseUserInput(
    schema,
    await ctx.params,
  );

  await authorizeUser(orgId);

  const deletedCount = await deleteFieldEvent({ eventId, orgId, projectId });
  if (deletedCount === 0) throw new NotFoundError("Field event not found");

  return NextResponse.json({ success: true });
});

const PUT = withErrorHandler<{ success: boolean; eventId: string }>(
  async (req, ctx) => {
    const { orgId, projectId, eventId } = parseUserInput(
      schema,
      await ctx.params,
    );

    const fieldEvent = parseUserInput(
      submitFieldEventDraftBodySchema,
      await req.json(),
    );
    const locale = await getLocale();

    await updateFieldEvent({ eventId, orgId, projectId }, fieldEvent, locale);

    return NextResponse.json({ success: true, eventId });
  },
);
