export const isInternalUserEmail = (
  email: string | null | undefined,
): boolean => Boolean(email?.toLowerCase().endsWith("@enlaye.com"));
