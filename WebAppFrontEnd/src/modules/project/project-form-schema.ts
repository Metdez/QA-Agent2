import { createZodI18n } from "@/lib/zod-i18n";
import z from "zod";

export function projectFormBaseSchemaFactory(t: (key: string) => string) {
  const zodI18n = createZodI18n(t);

  return z.object({
    projectFullName: z
      .string({
        required_error: zodI18n.required("projectFullName"),
        invalid_type_error: zodI18n.invalid_type_error("projectFullName"),
      })
      .min(2, zodI18n.min("projectFullName", 2))
      .max(200, zodI18n.max("projectFullName", 200)),
    projectNumber: z
      .string({
        invalid_type_error: zodI18n.invalid_type_error("projectNumber"),
      })
      .optional(),
    projectDisplayName: z
      .string({
        required_error: zodI18n.required("projectDisplayName"),
        invalid_type_error: zodI18n.invalid_type_error("projectDisplayName"),
      })
      .min(2, zodI18n.min("projectDisplayName", 2))
      .max(50, zodI18n.max("projectDisplayName", 50)),
    clientType: z
      .string({
        invalid_type_error: zodI18n.invalid_type_error("clientType"),
      })
      .optional(),
    address: z
      .string({
        invalid_type_error: zodI18n.invalid_type_error("address"),
      })
      .max(200, zodI18n.max("address", 200))
      .optional(),
    startDate: z
      .date({
        invalid_type_error: zodI18n.invalid_type_error("startDate"),
      })
      .nullable()
      .optional(),
    endDate: z
      .date({
        invalid_type_error: zodI18n.invalid_type_error("endDate"),
      })
      .nullable()
      .optional(),
    projectValue: z
      .number({
        invalid_type_error: zodI18n.invalid_type_error("projectValue"),
      })
      .nullable()
      .optional(),
    currency: z.enum(["USD", "EUR", "CAD"], {
      required_error: zodI18n.required("currency"),
      invalid_type_error: zodI18n.invalid_type_error("currency"),
    }),
  });
}

export function projectFormSchemaFactory(t: (key: string) => string) {
  const zodI18n = createZodI18n(t);

  return projectFormBaseSchemaFactory(t).refine(
    (data) => {
      if (data.endDate && data.startDate) {
        return data.endDate >= data.startDate;
      }
      return true;
    },
    {
      message: zodI18n.custom("endDateAfterStartDate"),
      path: ["endDate"],
    },
  );
}

export type ProjectFormData = z.infer<
  ReturnType<typeof projectFormSchemaFactory>
>;
