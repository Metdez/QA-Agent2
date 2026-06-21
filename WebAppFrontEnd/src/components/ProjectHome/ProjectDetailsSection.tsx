"use client";

import { Button } from "@/components/ui/button";
import type { Project } from "@/db";
import { EditProjectSheet } from "@/modules/project/update/EditProjectSheet";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

export { ProjectDetailsSection };

type DetailRowProps = {
  label: string;
  value: string | null | undefined;
};

const DetailRow: React.FC<DetailRowProps> = ({ label, value }) => {
  if (!value) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
        {label}
      </span>
      <span className="text-sm">{value}</span>
    </div>
  );
};

const formatTimezone = (tz: string): string => {
  try {
    return (
      new Intl.DateTimeFormat(undefined, {
        timeZone: tz,
        timeZoneName: "longGeneric",
      })
        .formatToParts(new Date())
        .find((p) => p.type === "timeZoneName")?.value ?? tz
    );
  } catch {
    return tz;
  }
};

const ProjectDetailsSection: React.FC<{ project: Project }> = ({ project }) => {
  const t = useTranslations();
  const tForm = useTranslations("createProjectForm");
  const [editOpen, setEditOpen] = useState(false);

  const startDate = project.startDate
    ? new Date(project.startDate).toLocaleDateString()
    : null;
  const endDate = project.endDate
    ? new Date(project.endDate).toLocaleDateString()
    : null;
  const projectValue =
    project.value != null
      ? `${project.value.toLocaleString()} ${project.currency ?? ""}`
      : null;
  const timeZone = project.timeZone ? formatTimezone(project.timeZone) : null;

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          <DetailRow
            label={tForm("projectDisplayName")}
            value={project.displayName}
          />
          <DetailRow
            label={tForm("projectNumber")}
            value={project.projectNumber}
          />
          <DetailRow label={tForm("clientType")} value={project.clientType} />
          <DetailRow label={tForm("address")} value={project.address} />
          <DetailRow label={tForm("timeZone")} value={timeZone} />
          <DetailRow label={tForm("startDate")} value={startDate} />
          <DetailRow label={tForm("endDate")} value={endDate} />
          <DetailRow label={tForm("projectValue")} value={projectValue} />
        </div>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 border-blue-600 text-blue-600 shadow-none hover:bg-blue-600/10 hover:text-blue-600 [&>svg]:text-blue-600"
          onClick={() => setEditOpen(true)}
        >
          <Pencil className="mr-1.5 h-3.5 w-3.5" />
          {t("editProject")}
        </Button>
      </div>

      <EditProjectSheet
        project={project}
        open={editOpen}
        onClose={() => setEditOpen(false)}
      />
    </>
  );
};
