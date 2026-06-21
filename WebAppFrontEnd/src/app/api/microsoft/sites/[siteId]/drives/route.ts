import { authenticateUser } from "@/lib/auth";
import { getSiteDrives } from "@/modules/microsoft/graph";
import { getMicrosoftToken } from "@/modules/microsoft/tokens/getMicrosoftToken";
import type { SharePointDrive } from "@/modules/microsoft/types";
import {
  JSONed,
  UnauthorizedError,
  withErrorHandler,
} from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

const paramsSchema = z.object({
  siteId: z.string(),
});

export type GetSharePointDrivesResponse = {
  drives: JSONed<SharePointDrive>[];
};

export const GET = withErrorHandler<GetSharePointDrivesResponse>(
  async (request, context) => {
    const { userId } = await authenticateUser();

    const token = await getMicrosoftToken(userId);
    if (!token) {
      throw new UnauthorizedError("No microsoft session");
    }

    const { siteId } = parseUserInput(paramsSchema, await context.params);

    const drives = await getSiteDrives(token, siteId);
    return NextResponse.json({ drives });
  },
);
