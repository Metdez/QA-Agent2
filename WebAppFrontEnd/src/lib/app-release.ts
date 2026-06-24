import { RELEASE_REGISTER } from "@/lib/release-register";

const getLatestReleaseWelcomeThreshold = (): Date | undefined => {
  const raw = RELEASE_REGISTER[0]?.releaseTimestamp?.trim();
  if (!raw) return undefined;

  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

export const shouldWelcomeNewEnlaye = (lastActiveAt: Date): boolean => {
  const cutoff = getLatestReleaseWelcomeThreshold();
  if (!cutoff) return false;

  return lastActiveAt.getTime() <= cutoff.getTime();
};
