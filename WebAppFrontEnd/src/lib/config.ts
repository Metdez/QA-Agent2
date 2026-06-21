import z from "zod/v4";

const envConfigSchema = z.object({
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string(),
  CLERK_SECRET_KEY: z.string(),
  AWS_REGION: z.string(),
  DOCUMENT_PROCESSING_QUEUE: z.string(),
  DOCUMENT_PROCESSING_JOB_DEFINITION: z.string(),
  AUTOMATION_JOB_QUEUE: z.string(),
  AUTOMATION_JOB_DEFINITION: z.string(),
  AWS_DYNAMIC_ASSETS_BUCKET: z.string(),
  NEXT_PUBLIC_AUTODESK_CLIENT_ID: z.string(),
  AUTODESK_CLIENT_SECRET: z.string(),
  NEXT_PUBLIC_MICROSOFT_CLIENT_ID: z.string(),
  NEXT_PUBLIC_MICROSOFT_TENANT_ID: z.string(),
  MICROSOFT_CLIENT_SECRET: z.string(),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string(),
  VAPID_PRIVATE_KEY: z.string(),
  NEXT_PUBLIC_BACKEND_API_URL: z.string(),
  DOCUMENT_BUCKET: z.string(),
  AUTOMATIONS_BUCKET: z.string(),
});

type Config = z.infer<typeof envConfigSchema>;

const mockConfig = (): Config =>
  new Proxy({} as Config, {
    get(_, key: string) {
      throw new Error(
        `config.${key} was accessed in a test but is not available in the test environment.\n` +
          `Either mock the module that uses it, or explicitly provide the value if the test genuinely needs it.`,
      );
    },
  });

// In the test environment, any config access that a test (or its imports)
// triggers is a bug — it means the test is reaching for a real external
// service that should be mocked. Throw immediately with a clear message
// rather than parsing env vars that are intentionally absent in tests.
export const config: Config =
  process.env.NODE_ENV === "test"
    ? mockConfig()
    : envConfigSchema.parse(process.env);
