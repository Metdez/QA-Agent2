"use client";

import type { AutomationType, Organization } from "@/db";
import React from "react";
import {
  AutomationOutcomeCard,
  type JobDownloadFormat,
} from "./AutomationOutcomeCard";
import type { AutomationJob } from "./types";

export { OutcomeJobsGrid };
export type { OutcomeJobsViewProps };

type OutcomeJobsViewProps = {
  jobs: AutomationJob[];
  organization: Organization;
  projectId: string;
  jobUserIds: string[];
  getDisplayType: (type: AutomationType) => string;
  onToggle: (jobId: string) => void;
  onEdit: (automationId: string) => void;
  onDownload: (job: AutomationJob, format: JobDownloadFormat) => void;
  onDelete: (job: AutomationJob) => void;
};

const OutcomeJobsGrid: React.FC<OutcomeJobsViewProps> = ({
  jobs,
  organization,
  jobUserIds,
  getDisplayType,
  onToggle,
  onEdit,
  onDownload,
  onDelete,
}) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {jobs.map((job) => (
      <AutomationOutcomeCard
        key={job.id}
        job={job}
        orgId={organization.id}
        jobUserIds={jobUserIds}
        displayType={getDisplayType(job.type)}
        onView={(j) => onToggle(j.id)}
        onEdit={(j) => onEdit(j.automationId)}
        onDelete={(j) => onDelete(j)}
        onDownload={(j, format) => onDownload(j, format)}
      />
    ))}
  </div>
);
