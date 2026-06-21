import { z } from "zod/v4";

export const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
});
