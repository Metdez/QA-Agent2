import { Hammer } from "lucide-react";

export const RELEASE_REGISTER = [
  {
    id: "rockport" as const,
    releaseTimestamp: "2026-05-10T00:00:00.000Z",
    releaseName: "Rockport",
    icon: Hammer,
    changeLogI18n: {
      releaseDate: "rockport.releaseDate",
      releaseChangeLog: "rockport.releaseChangeLog",
    },
    marketingI18n: {
      releaseDate: "rockport.releaseDate",
      releaseMarketingSummary: "rockport.releaseMarketingSummary",
    },
  },
] as const;

export type RegisteredRelease = (typeof RELEASE_REGISTER)[number];

export function getLatestReleaseName(): string {
  const raw = RELEASE_REGISTER[0]?.releaseName?.trim();
  return raw || "";
}
