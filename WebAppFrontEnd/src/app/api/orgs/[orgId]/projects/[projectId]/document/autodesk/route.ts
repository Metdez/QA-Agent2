import { authorizeUser } from "@/lib/auth";
import { AccFile } from "@/modules/autodesk";
import { collectAutodeskFiles } from "@/modules/autodesk/api/collectFiles";
import { findAutodeskIntegration } from "@/modules/autodesk/db/queries/integrations";
import { getAutodeskToken } from "@/modules/autodesk/tokens/getAutodeskToken";
import {
  JSONed,
  NotFoundError,
  UnauthorizedError,
  withErrorHandler,
} from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { paramsSchema } from "../../paramsSchema";

export type SyncFilesResponse = {
  files: JSONed<AccFile>[];
};

export const GET = withErrorHandler<SyncFilesResponse>(
  async (request, context) => {
    const { projectId, orgId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    const { userId } = await authorizeUser(orgId);

    const token = await getAutodeskToken(userId);
    if (!token) {
      throw new UnauthorizedError("No Autodesk session");
    }

    const integration = await findAutodeskIntegration(projectId);
    if (!integration) {
      throw new NotFoundError("No autodesk integration found");
    }

    const files = await collectAutodeskFiles(
      token,
      integration.accHubId,
      integration.accProjectId,
    );

    return NextResponse.json({ files });
  },
);
