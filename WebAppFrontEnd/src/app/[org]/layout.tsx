import { EnlayeSidebar } from "@/components/Layout/EnlayeSidebar";
import { Navbar } from "@/components/Layout/Navbar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getAutodeskSession, getProjectsByOrgId } from "@/db/queries";
import { authenticateUser, getUserOrgs } from "@/lib/auth";
import { UploadsProvider } from "@/modules/DocumentManagement/UploadsContext";
import { getMicrosoftSession } from "@/modules/microsoft/queries/sessions/queries";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function OrgLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ org: string }>;
}) {
  const { user } = await authenticateUser();
  const { org: orgId } = await params;

  // redirect users coming back to URLs (i.e. from their browser history)
  if (!isValidUuid(orgId)) return redirect("/");

  const orgs = await getUserOrgs(user.clerkId);
  const org = orgs.find((o) => o.id === orgId);
  if (!org) throw new Error(`Organization ${orgId} not found`);

  const cookieStore = await cookies();
  const openCookie = cookieStore.get("sidebar_state")?.value;
  const defaultOpen = openCookie !== "false";

  const projects = await getProjectsByOrgId(orgId);

  const autodesk = await getAutodeskSession(user.id);
  const microsoft = await getMicrosoftSession(user.id);

  const orgOptions = orgs.map((o) => ({ id: o.id, name: o.name }));

  return (
    <UploadsProvider>
      <SidebarProvider
        defaultOpen={defaultOpen}
        className="flex flex-col flex-1 [--header-height:calc(--spacing(14))]"
      >
        <Navbar
          orgs={orgOptions}
          projects={projects}
          org={org}
          activeIntegrations={{ autodesk, microsoft }}
          className="h-(--header-height)"
        />

        <div className="flex">
          <EnlayeSidebar orgs={orgOptions} projects={projects} org={org} />
          <SidebarInset className="pt-(--header-height) flex flex-1 min-h-0 h-screen flex-col">
            {children}
          </SidebarInset>
        </div>
      </SidebarProvider>
    </UploadsProvider>
  );
}

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const isValidUuid = (uuid: string): boolean => {
  return uuidRegex.test(uuid);
};
