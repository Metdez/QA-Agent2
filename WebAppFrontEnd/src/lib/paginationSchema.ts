import { DEFAULT_PAGE_SIZE, VALID_PAGE_SIZES } from "@/lib/pagination";
import { z } from "zod/v4";

export { paginationQuerySchema };

const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .refine((value) =>
      VALID_PAGE_SIZES.includes(value as (typeof VALID_PAGE_SIZES)[number]),
    )
    .default(DEFAULT_PAGE_SIZE),
});
