import { listOrgUsers } from "@/modules/users/listOrgUsers";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

export { GET };
export type { ListOrgUsersResponse };

const paramsSchema = z.object({
  orgId: z.string(),
});

const querySchema = z.object({
  ids: z
    .string()
    .optional()
    .transform((value) =>
      value
        ? value
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean)
        : undefined,
    )
    .pipe(z.array(z.uuid()).optional()),
});

type ListOrgUsersResponse = JSONed<Awaited<ReturnType<typeof listOrgUsers>>>;

const GET = withErrorHandler<ListOrgUsersResponse>(async (request, context) => {
  const { orgId } = parseUserInput(paramsSchema, await context.params);
  const { ids } = parseUserInput(
    querySchema,
    Object.fromEntries(new URL(request.url).searchParams),
  );

  const result = await listOrgUsers({ orgId, ids });

  return NextResponse.json(result);
});
