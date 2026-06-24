import { authenticateUser } from "@/lib/auth";
import { getSharePointSites } from "@/modules/microsoft/graph/getSharePointSites";
import { getMicrosoftToken } from "@/modules/microsoft/tokens/getMicrosoftToken";
import type { SharePointSite } from "@/modules/microsoft/types";
import {
  JSONed,
  UnauthorizedError,
  withErrorHandler,
} from "@/utils/api-errors";
import { NextResponse } from "next/server";

export type GetSharePointSitesResponse = {
  sites: JSONed<SharePointSite>[];
};

export const GET = withErrorHandler<GetSharePointSitesResponse>(async () => {
  const { userId } = await authenticateUser();
  const token = await getMicrosoftToken(userId);
  if (!token) {
    throw new UnauthorizedError("No microsoft session");
  }

  // NOTE: What happens if two users don't have access to the same site?
  const sites = await getSharePointSites(token);
  return NextResponse.json({ sites });
});
