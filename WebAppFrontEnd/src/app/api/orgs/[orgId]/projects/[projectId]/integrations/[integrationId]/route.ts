import { authorizeUser } from "@/lib/auth";
import { deleteIntegration } from "@/modules/microsoft/integrations/replaceIntegrations";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
  integrationId: z.string(),
});

export type DeleteIntegrationResponse = {
  success: boolean;
};

export const DELETE = withErrorHandler<
  DeleteIntegrationResponse | { error: { message: string } }
>(async (request, context) => {
  const { projectId, integrationId, orgId } = parseUserInput(
    paramsSchema,
    await context.params,
  );

  await authorizeUser(orgId);

  await deleteIntegration(projectId, integrationId);

  return NextResponse.json({ success: true });
});
