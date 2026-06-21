import { ProjectCard } from "@/app/[org]/(home)/projects/_components/project-card";
import { ProjectFilters } from "@/app/[org]/(home)/projects/_components/project-filters";
import { Separator } from "@/components/ui/separator";
import {
  getAutodeskSession,
  getOrganizationById,
  getProjectsByOrgId,
} from "@/db/queries";
import { authorizeUser } from "@/lib/auth";
import { getMicrosoftSession } from "@/modules/microsoft/queries/sessions/queries";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import CreateProjectCard from "./_components/create-project-card";
import { ProjectTable } from "./_components/project-table";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ org: string }>;
}): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  const { org: orgId } = await params;
  const org = await getOrganizationById(orgId);
  const pageTitle = org ? t("orgHome", { orgName: org.name }) : t("enlayeHome");

  return { title: `${pageTitle} | Enlaye` };
}

export default async function ProjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ search?: string; status?: string }>;
}) {
  const t = await getTranslations();
  const { org: orgId } = await params;

  const { userId, org } = await authorizeUser(orgId);

  const [projects, accSession, microsoftSession] = await Promise.all([
    getProjectsByOrgId(orgId),
    getAutodeskSession(userId),
    getMicrosoftSession(userId),
  ]);

  const { search, status } = await searchParams;
  const searchTerm = search?.toLowerCase();

  const filteredProjects = searchTerm
    ? projects.filter((p) => p.name.toLowerCase().includes(searchTerm))
    : projects;

  return (
    <>
      <h1 className="text-2xl font-bold">
        {t("sidebar.orgHome", { orgName: org.name })}
      </h1>
      <Separator />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CreateProjectCard org={org} currentProjects={projects.length} />
        {(accSession || microsoftSession) && (
          <ProjectCard
            title={t("connectProjects")}
            icon="Repeat2"
            href="projects/connect-projects"
          />
        )}
      </div>
      <h2 className="text-xl">{t("projectDatabase")}</h2>
      <Separator />
      <ProjectFilters
        searchPlaceholder={t("searchByProjectName")}
        initialSearch={search}
        initialStatus={status}
      />

      <div className="flex">
        {/* https://stackoverflow.com/questions/78341914/how-can-i-make-the-shadcn-ui-scrollarea-take-full-width-and-add-a-scroll-when-th
        w-1 + flex-1 below is crucial!! for the table to scroll horizontally */}
        <div className="w-1 flex-1 rounded-md border">
          <ProjectTable data={filteredProjects} />
        </div>
      </div>
    </>
  );
}
