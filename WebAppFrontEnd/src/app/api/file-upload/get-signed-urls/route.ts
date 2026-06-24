import { config } from "@/lib/config";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { s3Client } from "@/lib/aws-clients";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

export { POST };

const POST = withErrorHandler<GetSignedUrlsResponse>(async (request) => {
  const body = await request.json();
  const { fileNames } = parseUserInput(requestSchema, body);

  const signedUrls = await getSignedUrls({ fileNames });

  return NextResponse.json({ signedUrls });
});

const URL_EXPIRATION = 15 * 60; // 15 minutes

const requestSchema = z.object({
  fileNames: z.array(z.string()).min(1),
});

type SignedUrl = {
  fileName: string;
  signedUrl: string;
  expiresAt: string;
};

export type GetSignedUrlsResponse = {
  signedUrls: SignedUrl[];
};

const getSignedUrls = async ({
  fileNames,
}: {
  fileNames: string[];
}): Promise<SignedUrl[]> => {
  const expirationTime = new Date(Date.now() + URL_EXPIRATION * 1000);

  return Promise.all(
    fileNames.map(async (fileName) => {
      const Key = getKey(fileName);

      const command = new PutObjectCommand({
        Bucket: config.AWS_DYNAMIC_ASSETS_BUCKET,
        Key,
        ContentType: "image/jpeg", // Will be overridden by client if needed
      });

      const signedUrl = await getSignedUrl(s3Client, command, {
        expiresIn: URL_EXPIRATION,
      });

      return {
        fileName: Key,
        signedUrl,
        expiresAt: expirationTime.toISOString(),
      };
    }),
  );
};

const getKey = (fileName: string): string => {
  const timestamp = Date.now();
  const extension = fileName.split(".").pop() || "jpg";
  const s3FileName = `${timestamp}-${Math.random().toString(36).substring(2)}.${extension}`;
  return `field-photos/${s3FileName}`;
};
