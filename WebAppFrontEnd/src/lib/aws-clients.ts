import { BatchClient } from "@aws-sdk/client-batch";
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { S3Client } from "@aws-sdk/client-s3";
import { TranscribeClient } from "@aws-sdk/client-transcribe";
import { awsCredentialsProvider } from "@vercel/oidc-aws-credentials-provider";

// When AWS_ROLE_ARN is set (Vercel deployment), use OIDC federation.
// Otherwise fall back to the default credential chain (local SSO profile / env vars).
const credentials = process.env.AWS_ROLE_ARN
  ? awsCredentialsProvider({ roleArn: process.env.AWS_ROLE_ARN })
  : undefined;

export const s3Client = new S3Client({ credentials });
export const batchClient = new BatchClient({ credentials });
export const bedrockRuntimeClient = new BedrockRuntimeClient({ credentials });
export const transcribeClient = new TranscribeClient({ credentials });
