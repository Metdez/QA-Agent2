import type { AutomationListFilters } from "@/modules/automations/automationListFilters";
import { automationListQuerySchema } from "@/modules/automations/automationListQuerySchema";
import { createOrgAutomation } from "@/modules/automations/crud/createOrgAutomation";
import { listOrgAutomations } from "@/modules/automations/listOrgAutomations";
import { createOrgAutomationBodySchema } from "@/modules/automations/orgAutomationSchemas";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

export { GET, POST };
export type {
  CreateOrgAutomationBody,
  CreateOrgAutomationResponse,
  ListOrgAutomationsResponse,
};

const paramsSchema = z.object({
  orgId: z.string(),
});

const listQuerySchema =
  automationListQuerySchema satisfies z.ZodType<AutomationListFilters>;

type CreateOrgAutomationBody = z.infer<typeof createOrgAutomationBodySchema>;
type CreateOrgAutomationResponse = JSONed<{
  success: true;
  automationId: string;
}>;
type ListOrgAutomationsResponse = JSONed<
  Awaited<ReturnType<typeof listOrgAutomations>>
>;

const GET = withErrorHandler<ListOrgAutomationsResponse>(
  async (request, context) => {
    const { orgId } = parseUserInput(paramsSchema, await context.params);
    const { searchParams } = new URL(request.url);
    const filters = parseUserInput(listQuerySchema, {
      search: searchParams.get("search") ?? undefined,
      rbsCategory: searchParams.get("rbsCategory") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
      orderBy: searchParams.get("orderBy") ?? undefined,
    });

    const result = await listOrgAutomations({ orgId, filters });

    return NextResponse.json(result);
  },
);

const POST = withErrorHandler<CreateOrgAutomationResponse>(
  async (request, context) => {
    const { orgId } = parseUserInput(paramsSchema, await context.params);
    const input = parseUserInput(
      createOrgAutomationBodySchema,
      await request.json(),
    );

    const { automationId } = await createOrgAutomation({ orgId, input });

    return NextResponse.json({ success: true, automationId });
  },
);
