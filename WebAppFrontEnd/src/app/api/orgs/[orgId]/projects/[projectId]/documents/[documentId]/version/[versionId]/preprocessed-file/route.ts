import { authorizeUser } from "@/lib/auth";
import { getPreprocessedFileUrl } from "@/modules/document/getPreprocessedFileUrl";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

export { GET };

export type GetPreprocessedFileResponse = { url: string };

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
  documentId: z.string(),
  versionId: z.string(),
});

const GET = withErrorHandler<GetPreprocessedFileResponse>(async (_req, ctx) => {
  const { orgId, documentId, versionId } = parseUserInput(
    paramsSchema,
    await ctx.params,
  );
  await authorizeUser(orgId);

  const downloadUrl = await getPreprocessedFileUrl({
    orgId,
    documentId,
    versionId,
  });

  return NextResponse.json({ url: downloadUrl });
});
