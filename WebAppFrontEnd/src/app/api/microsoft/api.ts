import { request } from "@/lib/request";
import { GetSharePointDrivesResponse } from "./sites/[siteId]/drives/route";
import { GetSharePointSitesResponse } from "./sites/route";

export { getMicrosoftDrives, getMicrosoftSites };

export type { MicrosoftDrive, MicrosoftSite };

type MicrosoftSite = { id: string; name: string; displayName: string };
type MicrosoftDrive = { id: string; name: string };

const getMicrosoftSites = async () =>
  request<GetSharePointSitesResponse>(`/api/microsoft/sites`);

const getMicrosoftDrives = async (siteId: string) =>
  request<GetSharePointDrivesResponse>(
    `/api/microsoft/sites/${encodeURIComponent(siteId)}/drives`,
  );
