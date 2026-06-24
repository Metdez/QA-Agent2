import { request } from "@/lib/request";
import type { SyncFilesResponse } from "./route";
import type { MicrosoftSyncResponse } from "./sync/route";

export { getMicrosoftFiles, importMicrosoftFiles };

type MicrosoftSyncFile = {
  id: string;
  name: string;
  path: string;
  integrationId: string;
};

const getMicrosoftFiles = async (orgId: string, projectId: string) =>
  request<SyncFilesResponse>(
    `/api/orgs/${orgId}/projects/${projectId}/document/microsoft`,
  );

const importMicrosoftFiles = (
  orgId: string,
  projectId: string,
  files: MicrosoftSyncFile[],
  destinationPath?: string,
) =>
  request<MicrosoftSyncResponse>(
    `/api/orgs/${orgId}/projects/${projectId}/document/microsoft/sync`,
    {
      method: "POST",
      body: JSON.stringify({ files, destinationPath }),
    },
  );
