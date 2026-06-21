/** Same shape as FileDownloadInfo from microsoft/types for consistent API response. */
export type AccFileDownloadInfo = {
  id: string;
  name: string;
  path: string;
  downloadUrl: string;
  mimeType: string;
  size: number;
};

export type AccFile = {
  id: string;
  versionId: string;
  name: string;
  path: string;
};

export interface JsonApiRef {
  type: string;
  id: string;
  attributes?: {
    displayName?: string;
    name?: string;
    path?: string;
  };
  relationships?: {
    tip?: { data?: { type: string; id: string } };
  };
}

export interface JsonApiIncluded {
  type: string;
  id: string;
  attributes?: {
    displayName?: string;
    name?: string;
    size?: number;
    extension?: { data?: { mimeType?: string } };
  };
  relationships?: {
    storage?: { data?: { id: string } };
  };
}

export interface FolderContentsResponse {
  data?: JsonApiRef[];
  included?: JsonApiIncluded[];
  links?: { next?: { href?: string } };
}

export interface TopFoldersResponse {
  data?: Array<{ type: string; id: string; attributes?: { name?: string } }>;
}

/** Parse storage URN to bucketKey and objectKey. Format: urn:adsk.objects:os.object:{bucketKey}/{objectKey} */
export function parseStorageUrn(
  storageUrn: string,
): { bucketKey: string; objectKey: string } | null {
  const prefix = "urn:adsk.objects:os.object:";
  if (!storageUrn.startsWith(prefix)) return null;
  const rest = storageUrn.slice(prefix.length);
  const idx = rest.indexOf("/");
  if (idx <= 0) return null;
  return {
    bucketKey: rest.slice(0, idx),
    objectKey: rest.slice(idx + 1),
  };
}

/**
 * Converts a BIM360/ACC project id to a Data Management API project id.
 * @param accProjectId BIM360/ACC project id
 * @returns Data Management API project id
 */
export const formatToDmProjectId = (accProjectId: string): string =>
  accProjectId.startsWith("b.") ? accProjectId : `b.${accProjectId}`;
