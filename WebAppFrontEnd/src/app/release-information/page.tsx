import { authenticateUser, getUserOrgs } from "@/lib/auth";
import { buildOrgUrl } from "@/lib/navigation";
import { forbidden, redirect } from "next/navigation";

export default async function ReleaseInformationRedirectPage() {
  const { user } = await authenticateUser();
  const [org] = await getUserOrgs(user.clerkId);
  if (!org) return forbidden();
  redirect(buildOrgUrl(org.id, "/release-information"));
}
