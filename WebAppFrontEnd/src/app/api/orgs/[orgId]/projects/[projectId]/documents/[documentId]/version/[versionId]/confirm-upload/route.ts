import { INCOMPATIBLE_FILE_REASON } from "@/db/schema";
import { authorizeUser } from "@/lib/auth";
import { confirmDocumentVersionUpload } from "@/modules/document/confirmDocumentVersionUpload";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

export { POST };

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
  documentId: z.string(),
  versionId: z.string(),
});

const bodySchema = z.object({
  incompatibilityReason: z
    .enum([
      INCOMPATIBLE_FILE_REASON.fileTooLarge,
      INCOMPATIBLE_FILE_REASON.unsupportedExtension,
      INCOMPATIBLE_FILE_REASON.passwordProtected,
    ])
    .optional(),
});

export type ConfirmUploadOutput = {
  id: string;
  status: string;
  error?: string;
};

const POST = withErrorHandler<ConfirmUploadOutput>(async (req, ctx) => {
  const { orgId, projectId, documentId, versionId } = parseUserInput(
    paramsSchema,
    await ctx.params,
  );
  const { incompatibilityReason } = parseUserInput(
    bodySchema,
    await req.json().catch(() => ({})),
  );
  await authorizeUser(orgId);

  const result = await confirmDocumentVersionUpload({
    orgId,
    projectId,
    documentId,
    versionId,
    incompatibilityReason,
  });

  return NextResponse.json(result);
});
