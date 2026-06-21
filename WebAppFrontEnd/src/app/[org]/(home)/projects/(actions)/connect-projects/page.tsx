import ActionHeader from "@/app/[org]/(home)/projects/(actions)/_components/action-header";
import GoBackButton from "@/components/shared/go-back-button";
import { getAutodeskSession, getProjectsByOrgId } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { getMicrosoftSession } from "@/modules/microsoft/queries/sessions/queries";
import { Separator } from "@radix-ui/react-separator";
import { getTranslations } from "next-intl/server";
import StatusHeader from "../_components/status-header";
import StatusPopup from "../_components/status-popup";
import ConnectProjects from "./_components/connect-projects";

async function ConnectProjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ search?: string }>;
}) {
  const t = await getTranslations();
  const { org } = await params;
  const { userId } = await authorizeUser(org);
  const [projects, accSession, microsoftSession] = await Promise.all([
    getProjectsByOrgId(org),
    getAutodeskSession(userId),
    getMicrosoftSession(userId),
  ]);

  const hasAccSession = accSession !== null && accSession !== undefined;
  const hasMicrosoftSession =
    microsoftSession !== null && microsoftSession !== undefined;

  return (
    <>
      <GoBackButton className="w-fit justify-start" />
      <StatusHeader
        hasAccSession={hasAccSession}
        hasMicrosoftSession={hasMicrosoftSession}
      />
      <ActionHeader
        title={t("connectProjects")}
        description={t("chooseProjectInEnlayeToConnectTo")}
      />
      <Separator />
      <ConnectProjects
        orgId={org}
        hasAccSession={hasAccSession}
        hasMicrosoftSession={hasMicrosoftSession}
        projects={projects.sort((a, b) => a.name.localeCompare(b.name))}
        searchParams={await searchParams}
      />
      <StatusPopup
        hasAccSession={hasAccSession}
        hasMicrosoftSession={hasMicrosoftSession}
      />
    </>
  );
}

export default ConnectProjectsPage;
