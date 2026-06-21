import { getOrgFromParams } from "@/lib/navigation";
import SharedFeaturePage from "./SharedFeaturePageClient";

export default async function Page({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const org = getOrgFromParams(await params);
  return <SharedFeaturePage org={org} />;
}
