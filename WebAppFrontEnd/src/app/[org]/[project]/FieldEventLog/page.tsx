import { FieldEventIndexItem } from "@/components/fieldEvents/FieldEventIndexItem";
import { FieldEventLogTracker } from "@/components/fieldEvents/FieldEventLogTracker";
import { SectionHeader } from "@/components/shared/section-header";
import { Button } from "@/components/ui/button";
import { db, fieldEvent } from "@/db";
import { buildFieldAppUrl } from "@/lib/navigation";
import { and, eq, ilike } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { StatusFilter } from "./_components/filter";
import { Search } from "./_components/search";

const getFieldEvents = (
  orgId: string,
  projectId: string,
  query?: string,
  status?: "DRAFT" | "OPEN" | "CLOSED",
) =>
  db.query.fieldEvent.findMany({
    columns: {
      id: true,
      title: true,
      priority: true,
      status: true,
      location: true,
      dueDate: true,
      accIssueSubtypeLabel: true,
      accRootCauseLabel: true,
      createdAt: true,
    },
    where: and(
      eq(fieldEvent.orgId, orgId),
      eq(fieldEvent.projectId, projectId),
      ...(query ? [ilike(fieldEvent.title, `%${query}%`)] : []),
      ...(status ? [eq(fieldEvent.status, status)] : []),
    ),
    with: {
      user: true,
    },
  });

export type FieldEventIndexItem = Awaited<
  ReturnType<typeof getFieldEvents>
>[number];

const FieldEventLogPage = async ({
  params,
  searchParams,
}: {
  params: Promise<{ org: string; project: string }>;
  searchParams: Promise<{
    query?: string;
    status?: "DRAFT" | "OPEN" | "CLOSED";
  }>;
}) => {
  const t = await getTranslations();
  const { org, project } = await params;
  const { query, status } = await searchParams;
  const fieldEvents = await getFieldEvents(org, project, query, status);

  return (
    <>
      <div className="flex flex-col items-center space-y-4">
        <div className="w-full max-w-screen-lg space-y-4">
          <SectionHeader
            title={t("sidebar.fieldEventLog")}
            subtitle={t("fieldEventLogSubtitle")}
          />
          <div className="grid w-full grid-cols-4 items-center gap-4">
            <div className="col-span-2 min-w-0">
              <Search placeholder={t("searchByTitle")} />
            </div>
            <div className="col-span-1 min-w-0">
              <StatusFilter />
            </div>
            <div className="col-span-1 flex min-w-0 items-center justify-end">
              <Button asChild size="sm">
                <Link
                  href={buildFieldAppUrl({
                    orgId: org,
                    projectId: project,
                    path: "/events/new",
                  })}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {t("create")}
                  <ExternalLink className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
          {fieldEvents.map((item) => (
            <FieldEventIndexItem
              key={item.id}
              org={org}
              project={project}
              event={item}
            />
          ))}
        </div>
      </div>
      <FieldEventLogTracker
        org={org}
        project={project}
        fieldEvents={fieldEvents}
      />
    </>
  );
};

export default FieldEventLogPage;
