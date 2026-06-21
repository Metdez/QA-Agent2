import { createProject } from "@/modules/project/create/create-project";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

export { POST };
export type { CreateProjectBody, CreateProjectResponse };

const paramsSchema = z.object({ orgId: z.string() });

const bodySchema = z.object({
  projectFullName: z.string().min(2).max(200),
  projectNumber: z.string().optional(),
  projectDisplayName: z.string().min(2).max(50),
  clientType: z.string().optional(),
  address: z.string().max(200).optional(),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
  projectValue: z.number().nullable().optional(),
  currency: z.enum(["USD", "EUR", "CAD"]),
});

type CreateProjectBody = z.infer<typeof bodySchema>;
type CreateProjectResponse = { projectId: string };

const POST = withErrorHandler<CreateProjectResponse>(async (req, ctx) => {
  const { orgId } = parseUserInput(paramsSchema, await ctx.params);
  const data = parseUserInput(bodySchema, await req.json());
  const result = await createProject(orgId, data);
  return NextResponse.json(result, { status: 201 });
});
