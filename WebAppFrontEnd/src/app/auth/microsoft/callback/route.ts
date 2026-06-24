import { authenticateUser } from "@/lib/auth";
import { handleOAuthCallback } from "@/modules/integrations";
import { insertMicrosoftSession } from "@/modules/microsoft/queries/sessions/queries";
import { fetchTokens } from "@/modules/microsoft/tokens/fetchTokens";
import { BadRequestError, withErrorHandler } from "@/utils/api-errors";
import { NextRequest, NextResponse } from "next/server";

export const GET = withErrorHandler<Record<string, never>>(
  async (req: NextRequest) => {
    const { userId } = await authenticateUser();

    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    if (!code) throw new BadRequestError("Missing authorization code");

    const redirectUri = url.origin + url.pathname;
    const stateParam = url.searchParams.get("state");
    const origin = url.origin;

    const { redirectUrl } = await handleOAuthCallback(
      userId,
      { code, redirectUri, stateParam, origin },
      {
        fetchTokens,
        insertSession: insertMicrosoftSession,
      },
    );

    return NextResponse.redirect(redirectUrl) as NextResponse<
      Record<string, never>
    >;
  },
);
