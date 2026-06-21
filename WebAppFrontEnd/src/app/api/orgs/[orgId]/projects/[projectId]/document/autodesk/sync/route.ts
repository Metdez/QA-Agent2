import { authorizeUser } from "@/lib/auth";
import { importFiles } from "@/modules/autodesk/documentManagement/importFiles";
import { getAutodeskToken } from "@/modules/autodesk/tokens/getAutodeskToken";
import { ImportFileOptions } from "@/modules/integrations/types";
import { UnauthorizedError, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema } from "../../../paramsSchema";

export { POST };

const fileSchema = z.object({
  id: z.string(),
  /** Version (tip) URN required for signed download; item id must not be used. */
  versionId: z.string(),
  name: z.string(),
  path: z.string(),
});

const bodySchema = z.object({
  files: z.array(fileSchema).min(1),
  destinationPath: z.string().optional(),
});

export type AutodeskImportFilesResponse = {
  success: boolean;
};

const POST = withErrorHandler<AutodeskImportFilesResponse>(async (req, ctx) => {
  const { orgId, projectId } = parseUserInput(paramsSchema, await ctx.params);
  const { userId } = await authorizeUser(orgId);

  const body = await req.json();
  const { files, destinationPath } = parseUserInput(bodySchema, body);

  const token = await getAutodeskToken(userId);
  if (!token) {
    throw new UnauthorizedError("No Autodesk session");
  }

  const importFileOptions: ImportFileOptions = {
    destinationPath,
  };
  await importFiles(files, token, orgId, projectId, importFileOptions);

  return NextResponse.json({ success: true });
});
