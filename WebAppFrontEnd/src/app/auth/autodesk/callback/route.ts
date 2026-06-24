import { authenticateUser } from "@/lib/auth";
import { insertAutodeskSession } from "@/modules/autodesk/db/queries/sessions";
import { fetchTokens } from "@/modules/autodesk/tokens/fetchTokens";
import { handleOAuthCallback } from "@/modules/integrations";
import { BadRequestError, withErrorHandler } from "@/utils/api-errors";
import { NextRequest, NextResponse } from "next/server";

export { GET };

const GET = withErrorHandler<Record<string, never>>(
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
        insertSession: insertAutodeskSession,
      },
    );

    return NextResponse.redirect(redirectUrl) as NextResponse<
      Record<string, never>
    >;
  },
);
