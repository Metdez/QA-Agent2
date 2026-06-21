import { authenticateUser } from "@/lib/auth";
import { deleteMicrosoftSession } from "@/modules/microsoft/queries/sessions/queries";
import { withErrorHandler } from "@/utils/api-errors";
import { NextResponse } from "next/server";

export const DELETE = withErrorHandler<{ success: boolean }>(async () => {
  const { userId } = await authenticateUser();

  await deleteMicrosoftSession(userId);

  return NextResponse.json({
    success: true,
    message: "Microsoft account disconnected",
  });
});
