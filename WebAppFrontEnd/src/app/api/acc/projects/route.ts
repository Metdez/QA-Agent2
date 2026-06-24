import { authenticateUser } from "@/lib/auth";
import { getAutodeskToken } from "@/modules/autodesk/tokens/getAutodeskToken";
import { NextResponse } from "next/server";
import {
  hubIdToAccountId,
  listHubs,
  listProjectsInAccount,
} from "../../../../modules/autodesk";
import {
  HubAttributes,
  JsonApiResource,
} from "../../../../modules/autodesk/types";

export async function GET(req: Request) {
  const { userId } = await authenticateUser();

  const token = await getAutodeskToken(userId);
  if (!token) {
    return NextResponse.json({ error: "No Autodesk session" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const hubIdParam = searchParams.get("hubId");

  try {
    let hubs: JsonApiResource<HubAttributes>[] = [];

    if (hubIdParam) {
      hubs = [{ id: hubIdParam, type: "hubs", attributes: {} }];
    } else {
      hubs = await listHubs(token);
    }

    const projectsByHub = await Promise.all(
      hubs
        .filter((h) => typeof h.id === "string" && h.id.startsWith("b."))
        .map(async (hub) => {
          const accountId = hubIdToAccountId(hub.id);
          return listProjectsInAccount(token, accountId);
        }),
    );

    const projects = projectsByHub.flat();
    return NextResponse.json({ projects });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch projects";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
