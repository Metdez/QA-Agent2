import { FileDownloadInfo } from "../integrations/types";

export interface SharePointSite {
  id: string;
  description?: string;
  createdDateTime: string;
  lastModifiedDateTime: string;
  name: string;
  webUrl: string;
  displayName: string;
  root: Record<string, never>; // empty object
  siteCollection: {
    hostname: string;
  };
}

export interface SharePointSitesResponse {
  "@odata.context": string;
  value: SharePointSite[];
}

export interface SharePointDrive {
  id: string;
  name: string;
  driveType: string;
  webUrl?: string;
  description?: string;
}

export interface SharePointDrivesResponse {
  "@odata.context": string;
  value: SharePointDrive[];
}

export interface SharePointDriveItemsResponse {
  "@odata.context": string;
  value: SharePointDriveItem[];
}

export interface SharePointDriveItem {
  id: string;
  name: string;
  size: number;
  file?: {
    mimeType: string;
  };
  folder?: {
    childCount: number;
  };
  "@microsoft.graph.downloadUrl"?: string;
}

export interface SharepointLookupFile extends FileDownloadInfo {
  integrationId: string;
}

export type MicrosoftIntegration = {
  id: string;
  siteId: string;
  driveId: string;
  siteName?: string;
  driveName?: string;
};
