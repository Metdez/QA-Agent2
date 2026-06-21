import { updateProject } from "@/modules/project/update/update-project";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema } from "./paramsSchema";

export { PATCH };
export type { UpdateProjectBody, UpdateProjectResponse };

const bodySchema = z.object({
  projectFullName: z.string().min(2).max(200),
  projectDisplayName: z.string().min(2).max(50),
  projectNumber: z.string().optional(),
  clientType: z.string().optional(),
  address: z.string().max(200).optional(),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
  projectValue: z.number().nullable().optional(),
  currency: z.enum(["USD", "EUR", "CAD"]),
});

type UpdateProjectBody = z.infer<typeof bodySchema>;
type UpdateProjectResponse = { success: boolean };

const PATCH = withErrorHandler<UpdateProjectResponse>(async (req, ctx) => {
  const { orgId, projectId } = parseUserInput(paramsSchema, await ctx.params);
  const data = parseUserInput(bodySchema, await req.json());
  await updateProject(orgId, projectId, data);
  return NextResponse.json({ success: true });
});
