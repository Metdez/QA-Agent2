import { z } from "zod/v4";
import { BadRequestError } from "./api-errors";

const parseUserInput = <T extends z.ZodTypeAny>(
  schema: T,
  content: unknown,
): z.infer<T> => {
  const parsingResult = schema.safeParse(content);
  if (!parsingResult.success) {
    throw new BadRequestError(parsingResult.error.message);
  }
  return parsingResult.data;
};

export { parseUserInput };
