import { authorizeUser } from "@/lib/auth";
import { ImportFileOptions } from "@/modules/integrations/types";
import { importFiles } from "@/modules/microsoft/document/importFiles";
import { getMicrosoftIntegrations } from "@/modules/microsoft/queries/integrations/queries";
import { getMicrosoftToken } from "@/modules/microsoft/tokens/getMicrosoftToken";
import {
  NotFoundError,
  UnauthorizedError,
  withErrorHandler,
} from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema } from "../../../paramsSchema";

export { POST };

const fileSchema = z.object({
  id: z.string(),
  name: z.string(),
  path: z.string(),
  integrationId: z.string(),
});

const bodySchema = z.object({
  files: z.array(fileSchema).min(1),
  destinationPath: z.string().optional(),
});

export type MicrosoftSyncResponse = {
  success: boolean;
};

const POST = withErrorHandler<MicrosoftSyncResponse>(async (req, ctx) => {
  const { orgId, projectId } = parseUserInput(paramsSchema, await ctx.params);
  const { userId } = await authorizeUser(orgId);

  const body = await req.json();
  const { files, destinationPath } = parseUserInput(bodySchema, body);

  const token = await getMicrosoftToken(userId);
  if (!token) {
    throw new UnauthorizedError("No Microsoft session");
  }

  const integrations = await getMicrosoftIntegrations(projectId);
  if (integrations.length === 0) {
    throw new NotFoundError("No Microsoft integrations found");
  }

  const importFileOptions: ImportFileOptions = {
    destinationPath,
  };
  await importFiles(files, token, orgId, projectId, importFileOptions);

  return NextResponse.json({ success: true });
});
