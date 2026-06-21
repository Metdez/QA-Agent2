import { authenticateUser } from "@/lib/auth";
import { deleteAutodeskSession } from "@/modules/autodesk/db/queries/sessions";
import { withErrorHandler } from "@/utils/api-errors";
import { NextResponse } from "next/server";

export const DELETE = withErrorHandler<{ success: boolean }>(async () => {
  const { userId } = await authenticateUser();

  await deleteAutodeskSession(userId);

  return NextResponse.json({
    success: true,
    message: "Autodesk account disconnected",
  });
});
