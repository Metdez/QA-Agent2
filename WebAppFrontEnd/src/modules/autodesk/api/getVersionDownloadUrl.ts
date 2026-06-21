import type { JsonApiIncluded } from "./documentTypes";
import { parseStorageUrn } from "./documentTypes";
import { getAutodesk } from "./fetchAutodesk";
import { getSignedS3DownloadUrl } from "./getSignedS3Download";

/** Fetch version to get storage id when not present in included. */
export async function getVersionStorageId(
  token: string,
  dmProjectId: string,
  versionId: string,
): Promise<string | null> {
  const response = await getAutodesk<{
    data?: { relationships?: { storage?: { data?: { id?: string } } } };
  }>(
    `/data/v1/projects/${encodeURIComponent(dmProjectId)}/versions/${encodeURIComponent(versionId)}`,
    token,
    "application/vnd.api+json",
  );

  return response.data?.relationships?.storage?.data?.id ?? null;
}

export function findIncludedVersion(
  included: JsonApiIncluded[] | undefined,
  versionId: string,
): JsonApiIncluded | undefined {
  return included?.find((i) => i.type === "versions" && i.id === versionId);
}

export async function getVersionDownloadUrl(
  token: string,
  dmProjectId: string,
  versionId: string,
  versionIncluded?: JsonApiIncluded,
): Promise<string> {
  const storageId =
    versionIncluded?.relationships?.storage?.data?.id ??
    (await getVersionStorageId(token, dmProjectId, versionId));

  if (!storageId) throw new Error("Version has no storage");

  const parsed = parseStorageUrn(storageId);
  if (!parsed) throw new Error(`Invalid storage URN: ${storageId}`);

  const signedUrl = await getSignedS3DownloadUrl(
    token,
    parsed.bucketKey,
    parsed.objectKey,
  );

  if (!signedUrl) throw new Error("signeds3download returned no URL");
  return signedUrl;
}
