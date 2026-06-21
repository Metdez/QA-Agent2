import { serverLogger } from "@/lib/logs";
import { getAutodeskToken } from "@/modules/autodesk/tokens/getAutodeskToken";
import { NextRequest, NextResponse } from "next/server";
import { listProjects } from "../../../../modules/autodesk";

export async function POST(req: NextRequest) {
  try {
    const { accProjectId, userId } = await req.json();

    if (!accProjectId || !userId) {
      return NextResponse.json(
        { error: "Missing parameters" },
        { status: 400 },
      );
    }

    const accessToken = await getAutodeskToken(userId);

    if (!accessToken) {
      return NextResponse.json(
        { error: "No Autodesk session" },
        { status: 401 },
      );
    }

    const projects = await listProjects(accessToken);
    const hasAccess = projects.some((p) => p.id === accProjectId);

    return NextResponse.json({ hasAccess });
  } catch (err: unknown) {
    serverLogger.error({ err }, "has-project-access error");
    const message = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
