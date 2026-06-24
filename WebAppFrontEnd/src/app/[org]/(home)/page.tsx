import { buildOrgUrl } from "@/lib/navigation";
import { redirect } from "next/navigation";

export default async function Home({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  redirect(buildOrgUrl(org, "/projects"));
}
