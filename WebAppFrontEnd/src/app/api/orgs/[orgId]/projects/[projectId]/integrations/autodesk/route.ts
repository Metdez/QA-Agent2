import { authorizeUser } from "@/lib/auth";
import {
  deleteAutodeskIntegration,
  findAutodeskIntegration,
  replaceAutodeskIntegration,
} from "@/modules/autodesk/db/queries/integrations";
import { AutodeskIntegration } from "@/modules/autodesk/types";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
});

export type GetAutodeskIntegrationResponse = {
  integration: AutodeskIntegration | null;
};

export const GET = withErrorHandler<GetAutodeskIntegrationResponse>(
  async (request, context) => {
    const { projectId, orgId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    await authorizeUser(orgId);

    const integration = await findAutodeskIntegration(projectId);

    return NextResponse.json({
      integration: integration ?? null,
    });
  },
);

export const DELETE = withErrorHandler<{ success: boolean }>(
  async (request, context) => {
    const { projectId, orgId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    await authorizeUser(orgId);

    await deleteAutodeskIntegration(projectId);

    return NextResponse.json({ success: true });
  },
);

const putBodySchema = z.object({
  accProjectId: z.string(),
  accHubId: z.string(),
  accProjectName: z.string(),
});
export type PutAutodeskIntegrationResponse = {
  integration: AutodeskIntegration;
};

export const PUT = withErrorHandler<PutAutodeskIntegrationResponse>(
  async (request, context) => {
    const { projectId, orgId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    await authorizeUser(orgId);

    const { accProjectId, accHubId, accProjectName } = parseUserInput(
      putBodySchema,
      await request.json(),
    );

    const integration = await replaceAutodeskIntegration({
      projectId,
      accProjectId,
      accHubId,
      accProjectName,
    });

    return NextResponse.json({
      integration,
    });
  },
);
