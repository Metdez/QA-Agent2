"use client";

import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Project } from "@/db";
import { useAutodeskProjects } from "@/modules/autodesk/hooks/use-autodesk-projects";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { ConnectProjectFilters } from "./connect-project-filters";
import { ConnectProjectTable } from "./connect-project-table";

function ConnectProjects({
  orgId,
  searchParams,
  projects,
  hasAccSession,
  hasMicrosoftSession,
}: {
  orgId: string;
  projects: Project[];
  searchParams: { search?: string };
  hasAccSession: boolean;
  hasMicrosoftSession: boolean;
}) {
  const t = useTranslations();
  const urlSearch = useSearchParams();
  const clientSearch = urlSearch?.get("search") ?? "";
  const search = clientSearch.toLowerCase();

  const { data: accProjects, isLoading: accLoading } = useAutodeskProjects(
    undefined,
    {
      enabled: hasAccSession,
    },
  );

  const isLoading = hasAccSession && accLoading;
  const showNothing = !hasAccSession && !hasMicrosoftSession;
  const accProjectsList =
    hasAccSession && accProjects !== null && accProjects !== undefined
      ? accProjects.projects
      : [];

  if (isLoading) {
    return (
      <>
        <div className="mb-4">
          <Skeleton className="h-10 w-1/3" />
        </div>
        <div className="mb-4">
          <Skeleton className="h-8 w-full" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-6 w-full" />
          ))}
        </div>
      </>
    );
  }

  if (showNothing) return null;

  const filteredEnlayeProjects = projects.filter((p) => {
    const matchesSearch =
      !search || (p.name ?? "").toLowerCase().includes(search);
    return matchesSearch;
  });

  return (
    <>
      <ConnectProjectFilters
        searchPlaceholder={t("searchByProjectName")}
        initialSearch={searchParams.search}
      />

      <div className="flex">
        {/* https://stackoverflow.com/questions/78341914/how-can-i-make-the-shadcn-ui-scrollarea-take-full-width-and-add-a-scroll-when-th
              w-1 below is crucial!! for the table to scroll horizontally */}
        <ScrollArea type="always" className="w-1 flex-1 rounded-md border">
          <ConnectProjectTable
            orgId={orgId}
            accProjects={accProjectsList}
            enlayeProjects={filteredEnlayeProjects}
            hasAccSession={hasAccSession}
            hasMicrosoftSession={hasMicrosoftSession}
          />
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </>
  );
}
export default ConnectProjects;
