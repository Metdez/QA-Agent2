import { deleteOrgAutomation } from "@/modules/automations/crud/deleteOrgAutomation";
import { getOrgAutomation } from "@/modules/automations/crud/getOrgAutomation";
import { updateOrgAutomation } from "@/modules/automations/crud/updateOrgAutomation";
import { orgAutomationInputSchema } from "@/modules/automations/orgAutomationSchemas";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

export { DELETE, GET, PATCH };
export type {
  DeleteOrgAutomationResponse,
  GetOrgAutomationResponse,
  UpdateOrgAutomationBody,
  UpdateOrgAutomationResponse,
};

const paramsSchema = z.object({
  orgId: z.string(),
  automationId: z.uuid(),
});

type UpdateOrgAutomationBody = z.infer<typeof orgAutomationInputSchema>;
type UpdateOrgAutomationResponse = JSONed<{ success: true }>;
type DeleteOrgAutomationResponse = JSONed<{ success: true }>;
type GetOrgAutomationResponse = JSONed<
  Awaited<ReturnType<typeof getOrgAutomation>>
>;

const GET = withErrorHandler<GetOrgAutomationResponse>(
  async (_request, context) => {
    const { orgId, automationId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    const automation = await getOrgAutomation({ orgId, automationId });

    return NextResponse.json(automation);
  },
);

const PATCH = withErrorHandler<UpdateOrgAutomationResponse>(
  async (request, context) => {
    const { orgId, automationId } = parseUserInput(
      paramsSchema,
      await context.params,
    );
    const input = parseUserInput(
      orgAutomationInputSchema,
      await request.json(),
    );

    await updateOrgAutomation({ orgId, automationId, input });

    return NextResponse.json({ success: true });
  },
);

const DELETE = withErrorHandler<DeleteOrgAutomationResponse>(
  async (_request, context) => {
    const { orgId, automationId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    await deleteOrgAutomation({ orgId, automationId });

    return NextResponse.json({ success: true });
  },
);
