import { authorizeUser } from "@/lib/auth";
import { getAutodeskIntegrationsByOrgId } from "@/modules/autodesk/db/queries/integrations";
import { AutodeskIntegration } from "@/modules/autodesk/types";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

const paramsSchema = z.object({
  orgId: z.string(),
});

export type GetAutodeskIntegrationsByOrgResponse = {
  integrations: AutodeskIntegration[];
};

export const GET = withErrorHandler<GetAutodeskIntegrationsByOrgResponse>(
  async (request, context) => {
    const { orgId } = parseUserInput(paramsSchema, await context.params);

    await authorizeUser(orgId);

    const integrations = await getAutodeskIntegrationsByOrgId(orgId);

    return NextResponse.json({ integrations });
  },
);
