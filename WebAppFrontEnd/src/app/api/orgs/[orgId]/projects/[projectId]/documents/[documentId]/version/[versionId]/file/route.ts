import { authorizeUser } from "@/lib/auth";
import { getDocumentFileUrl } from "@/modules/document/getDocumentFileUrl";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

export { GET };

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
  documentId: z.string(),
  versionId: z.string(),
});

const GET = withErrorHandler<void>(async (_req, ctx) => {
  const { orgId, projectId, documentId, versionId } = parseUserInput(
    paramsSchema,
    await ctx.params,
  );
  await authorizeUser(orgId);

  const downloadUrl = await getDocumentFileUrl({
    orgId,
    projectId,
    documentId,
    versionId,
  });

  return NextResponse.redirect(downloadUrl, 302);
});
