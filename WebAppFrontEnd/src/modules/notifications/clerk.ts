import { createClerkClient } from "@clerk/backend";

const { CLERK_SECRET_KEY } = process.env;

export const clerk = createClerkClient({
  secretKey: CLERK_SECRET_KEY,
});
