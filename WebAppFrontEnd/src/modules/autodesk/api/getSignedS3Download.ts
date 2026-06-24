import { getAutodesk } from "./fetchAutodesk";

export async function getSignedS3DownloadUrl(
  token: string,
  bucketKey: string,
  objectKey: string,
): Promise<string> {
  const response = await getAutodesk<{ signedUrl?: string; url?: string }>(
    `/oss/v2/buckets/${encodeURIComponent(bucketKey)}/objects/${encodeURIComponent(objectKey)}/signeds3download`,
    token,
  );

  return response.signedUrl ?? response.url ?? "";
}
