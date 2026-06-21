import { addedFileStatus } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { createDocumentVersion } from "@/modules/document/createDocumentVersion";
import type { DocumentTreeOutput } from "@/modules/document/DocumentTree/getDocumentTree";
import { getDocumentTreeWithIntegrationsControl } from "@/modules/document/DocumentTree/getDocumentTreeWithIntegrationsControl";
import { SourceKind } from "@/modules/document/DocumentTree/types";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema } from "../paramsSchema";

export type { DocumentItem } from "@/modules/document/DocumentTree/getDocumentTree";
export { GET, POST };
export type { GetDocumentTreeOutput, GetDocumentTreeQuery };

const statusSchema = z.enum(addedFileStatus.enumValues);
const sourceArray = Object.values(SourceKind);
const sourceSchema = z.enum(sourceArray);
const querySchema = z.object({
  path: z.string().optional(),
  status: statusSchema.optional(),
  query: z.string().optional(),
  source: sourceSchema.optional(),
});

type GetDocumentTreeQuery = z.infer<typeof querySchema>;
type GetDocumentTreeOutput = JSONed<DocumentTreeOutput>;

const GET = withErrorHandler<GetDocumentTreeOutput>(async (req, ctx) => {
  const context = parseUserInput(paramsSchema, await ctx.params);

  const { userId } = await authorizeUser(context.orgId);

  const { searchParams } = new URL(req.url);

  const parsed = parseUserInput(querySchema, {
    path: searchParams.get("path") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    query: searchParams.get("query") ?? undefined,
    source: searchParams.get("source") ?? undefined,
  });

  const result = await getDocumentTreeWithIntegrationsControl({
    scopeOptions: {
      orgId: context.orgId,
      projectId: context.projectId,
      userId,
    },
    filterOptions: {
      path: parsed.path,
      status: parsed.status,
      query: parsed.query,
      source: parsed.source,
    },
  });

  return NextResponse.json(result);
});

const bodySchema = z.object({
  path: z.string().min(1),
  size: z.number().int().positive(),
  contentType: z.string(),
  overwrite: z.boolean().optional(),
  checksum: z.string(),
});

export type InitUploadInput = z.infer<typeof bodySchema>;
export type InitUploadOutput = {
  documentId: string;
  documentVersionId: string;
  /** upload is not required if the file is already in the system */
  uploadUrl?: string;
};

const POST = withErrorHandler<InitUploadOutput>(async (req, ctx) => {
  const { orgId, projectId } = parseUserInput(paramsSchema, await ctx.params);
  const body = await req.json();
  const parsed = parseUserInput(bodySchema, body);
  const result = await createDocumentVersion({
    orgId,
    projectId,
    ...parsed,
  });
  return NextResponse.json(result);
});
