import { s3Client } from "@/lib/aws-clients";
import { GetObjectCommand, S3ServiceException } from "@aws-sdk/client-s3";

export { readAutomationJobS3Object };

const isNotFound = (error: unknown): boolean =>
  error instanceof S3ServiceException &&
  (error.name === "NoSuchKey" || error.$metadata.httpStatusCode === 404);

const readAutomationJobS3Object = async ({
  bucket,
  key,
}: {
  bucket: string;
  key: string;
}): Promise<string | null> => {
  try {
    const response = await s3Client.send(
      new GetObjectCommand({ Bucket: bucket, Key: key }),
    );
    return (await response.Body?.transformToString()) ?? null;
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
};
