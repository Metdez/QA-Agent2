import { authorizeUser } from "@/lib/auth";
import { deleteDocument } from "@/modules/document/deleteDocument";
import { SourceKind } from "@/modules/document/DocumentTree/types";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema } from "../../paramsSchema";

export { DELETE };

const deleteParamsSchema = paramsSchema.extend({
  documentId: z.string(),
});
const bodySchema = z.object({
  sourceKind: z.enum(Object.values(SourceKind)),
});
export type DeleteDocumentOutput = { success: boolean };

const DELETE = withErrorHandler<DeleteDocumentOutput>(async (req, ctx) => {
  const { orgId, projectId, documentId } = parseUserInput(
    deleteParamsSchema,
    await ctx.params,
  );
  const body = await req.json();
  const { sourceKind } = parseUserInput(bodySchema, body);

  await authorizeUser(orgId);

  await deleteDocument({
    orgId,
    projectId,
    documentId,
    sourceKind,
  });

  return NextResponse.json({ success: true });
});
