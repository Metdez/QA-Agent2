import { s3Client } from "@/lib/aws-clients";
import { _Object, ListObjectsV2Command } from "@aws-sdk/client-s3";

/** @deprecated */
const isValidBucket = (bucketName: string) => bucketName.endsWith("-pdfs");

const listS3Files = async (bucket: { name: string }, prefix?: string) => {
  return getS3Objects(
    bucket,
    (item) => {
      if (!item.Key) throw new Error("File key is null", { cause: item });
      return item.Key;
    },
    prefix,
  );
};

const getS3Objects = async <T>(
  bucket: { name: string },
  format: (object: _Object) => T,
  prefix?: string,
) => {
  const files: T[] = [];
  let continuationToken: string | undefined;
  do {
    const command = new ListObjectsV2Command({
      Bucket: bucket.name,
      MaxKeys: 1000,
      Prefix: prefix,
      ContinuationToken: continuationToken,
    });
    const response = await s3Client.send(command);
    if (!response.Contents) continue;
    files.push(...response.Contents.map(format));
    continuationToken = response.NextContinuationToken;
  } while (continuationToken);
  return files;
};

export { getS3Objects, isValidBucket, listS3Files };
