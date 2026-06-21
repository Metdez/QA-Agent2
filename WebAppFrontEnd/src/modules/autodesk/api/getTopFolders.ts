import type { TopFoldersResponse } from "./documentTypes";
import { getAutodesk } from "./fetchAutodesk";

export async function getTopFolders(
  token: string,
  hubId: string,
  dmProjectId: string,
): Promise<string[]> {
  const j = await getAutodesk<TopFoldersResponse>(
    `/project/v1/hubs/${encodeURIComponent(hubId)}/projects/${encodeURIComponent(dmProjectId)}/topFolders`,
    token,
  );
  const data = j.data ?? [];
  return data.map((d) => d.id).filter(Boolean);
}
