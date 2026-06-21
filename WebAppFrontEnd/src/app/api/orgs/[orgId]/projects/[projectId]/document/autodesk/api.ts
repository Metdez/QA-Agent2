import { request } from "@/lib/request";
import type { AccFile } from "@/modules/autodesk";
import type { AutodeskImportFilesResponse } from "./sync/route";

export { getAutodeskFiles, importAutodeskFiles };

type GetAutodeskFilesResponse = { files: AccFile[] };

const getAutodeskFiles = (orgId: string, projectId: string) =>
  request<GetAutodeskFilesResponse>(
    `/api/orgs/${orgId}/projects/${projectId}/document/autodesk`,
  );

const importAutodeskFiles = (
  orgId: string,
  projectId: string,
  files: AccFile[],
  destinationPath?: string,
) =>
  request<AutodeskImportFilesResponse>(
    `/api/orgs/${orgId}/projects/${projectId}/document/autodesk/sync`,
    {
      method: "POST",
      body: JSON.stringify({ files, destinationPath }),
    },
  );
