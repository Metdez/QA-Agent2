import { automationType, rbsCategory } from "@/db";
import { AUTOMATION_DESCRIPTION_MIN_LENGTH } from "@/modules/automations/automationTopics";
import { z } from "zod/v4";

export const orgAutomationInputSchema = z.object({
  type: z.enum(automationType.enumValues),
  topics: z.array(z.unknown()),
  isAdvanced: z.boolean(),
  description: z.string().min(AUTOMATION_DESCRIPTION_MIN_LENGTH),
  rbsCategory: z.enum(rbsCategory.enumValues).nullish(),
  title: z.string().min(1),
});

export const createOrgAutomationBodySchema = orgAutomationInputSchema;
