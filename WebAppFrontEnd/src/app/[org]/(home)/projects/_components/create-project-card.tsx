"use client";

import { ConditionalTooltip } from "@/components/conditional-tooltip";
import CreateProjectModal from "@/modules/project/create/CreateProjectModal";
import { isProjectLimitReached } from "@/modules/project/isProjectLimitReached";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ProjectCard } from "./project-card";

type Props = {
  org: { maxProjects: number | null };
  currentProjects: number;
};

const ProjectLimitTooltip: React.FC<{
  maxProjects: number;
  current: number;
}> = ({ maxProjects, current }) => {
  const t = useTranslations();

  if (current >= maxProjects)
    return (
      <>
        <p>{t("projectLimitReached", { max: maxProjects })}</p>
        <p>{t("projectLimitContact")}</p>
      </>
    );

  return <p>{t("projectLimitUsage", { current, max: maxProjects })}</p>;
};

const CreateProjectCard: React.FC<Props> = ({ org, currentProjects }) => {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const t = useTranslations();

  const limitReached = isProjectLimitReached(org.maxProjects, currentProjects);

  const tooltipContent =
    org.maxProjects != null ? (
      <ProjectLimitTooltip
        maxProjects={org.maxProjects}
        current={currentProjects}
      />
    ) : undefined;

  return (
    <>
      <ConditionalTooltip tooltip={tooltipContent}>
        <ProjectCard
          title={t("createProject")}
          icon="FilePlus"
          onClick={limitReached ? undefined : () => setIsCreateModalOpen(true)}
          href={undefined}
          disabled={limitReached}
        />
      </ConditionalTooltip>
      <CreateProjectModal
        open={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </>
  );
};

export default CreateProjectCard;
