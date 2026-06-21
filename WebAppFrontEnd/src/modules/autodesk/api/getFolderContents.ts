import type {
  FolderContentsResponse,
  JsonApiIncluded,
  JsonApiRef,
} from "./documentTypes";
import { getAutodesk } from "./fetchAutodesk";

const PAGE_LIMIT = 200;

export async function getFolderContentsPage(
  token: string,
  dmProjectId: string,
  folderId: string,
  page = 0,
): Promise<FolderContentsResponse> {
  const params = new URLSearchParams({
    "page[number]": String(page),
    "page[limit]": String(PAGE_LIMIT),
  });

  return getAutodesk<FolderContentsResponse>(
    `/data/v1/projects/${encodeURIComponent(dmProjectId)}/folders/${encodeURIComponent(folderId)}/contents?${params}`,
    token,
  );
}

export async function getFolderContents(
  token: string,
  dmProjectId: string,
  folderId: string,
): Promise<FolderContentsResponse> {
  const allData: JsonApiRef[] = [];
  const allIncluded: JsonApiIncluded[] = [];

  let page = 0;
  let next: string | undefined;
  do {
    const res = await getFolderContentsPage(token, dmProjectId, folderId, page);
    if (res.data) allData.push(...res.data);
    if (res.included) allIncluded.push(...res.included);

    next = res.links?.next?.href;
    page++;
  } while (next && page < 50); // 50 pages is a safe limit to avoid infinite loops

  return { data: allData, included: allIncluded };
}
