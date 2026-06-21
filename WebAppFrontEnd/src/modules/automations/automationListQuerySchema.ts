import { paginationQuerySchema } from "@/lib/paginationSchema";
import { z } from "zod/v4";
import { automationOrderKeySchema } from "./automationOrderKey";

export { automationListQuerySchema };

const automationListQuerySchema = paginationQuerySchema.extend({
  search: z.string().optional(),
  rbsCategory: z.string().optional(),
  orderBy: automationOrderKeySchema.optional(),
});
