import { authorizeUser } from "@/lib/auth";
import { createIntegration } from "@/modules/microsoft/integrations/replaceIntegrations";
import { getMicrosoftIntegrations } from "@/modules/microsoft/queries/integrations/queries";
import type { MicrosoftIntegration } from "@/modules/microsoft/types";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
});

export type { MicrosoftIntegration };

export type GetMicrosoftIntegrationsResponse = {
  integrations: MicrosoftIntegration[];
};

export const GET = withErrorHandler<
  GetMicrosoftIntegrationsResponse | { error: { message: string } }
>(async (request, context) => {
  const { orgId, projectId } = parseUserInput(
    paramsSchema,
    await context.params,
  );
  await authorizeUser(orgId);

  const integrations = await getMicrosoftIntegrations(projectId);

  return NextResponse.json({ integrations });
});

export type CreateMicrosoftIntegrationResponse = {
  integration: MicrosoftIntegration;
};

const createBodySchema = z.object({
  siteId: z.string().min(1),
  driveId: z.string().min(1),
  siteName: z.string(),
  driveName: z.string(),
});

export const POST = withErrorHandler<
  CreateMicrosoftIntegrationResponse | { error: { message: string } }
>(async (request, context) => {
  const { orgId, projectId } = parseUserInput(
    paramsSchema,
    await context.params,
  );
  await authorizeUser(orgId);

  const body = parseUserInput(createBodySchema, await request.json());

  const integration = await createIntegration(projectId, body);

  return NextResponse.json({ integration });
});
