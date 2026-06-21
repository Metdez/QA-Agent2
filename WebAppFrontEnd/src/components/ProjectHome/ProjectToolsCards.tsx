import { ClipboardSignatureIcon } from "@/components/icons/ClipboardSignatureIcon";
import { DocsCompareIcon } from "@/components/icons/DocsCompareIcon";
import { DocumentsIcon } from "@/components/icons/DocumentsIcon";
import { RiskRegisterIcon } from "@/components/icons/RiskRegisterIcon";
import { ToolBoxIcon } from "@/components/icons/ToolBoxIcon";
import { SectionHeader } from "@/components/shared/section-header";
import { Organization } from "@/db";
import {
  isRisksAndOpportunitiesFeatureEnabled,
  isSingleProjectCompareFeatureEnabled,
} from "@/lib/featureFlags";
import { buildProjectUrl } from "@/lib/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import ProjectCard from "./projectCard";

type ProjectToolsCardProps = {
  org: Organization;
  projectId: string;
};

function ProjectToolCards({ org, projectId }: ProjectToolsCardProps) {
  const t = useTranslations();

  return (
    <div className="w-full">
      <div className="gap-3 border-b py-4">
        <SectionHeader title={t("projectTools")} />
      </div>
      <div className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          className="block"
          href={buildProjectUrl({
            orgId: org.id,
            projectId,
            path: "/DocumentManagement",
          })}
        >
          <ProjectCard
            Icon={DocumentsIcon}
            title={t("projectDocument")}
            description={t("projectDocumentDescription")}
          />
        </Link>

        <Link
          className="block"
          href={buildProjectUrl({
            orgId: org.id,
            projectId,
            path: "/ProjectChat",
          })}
        >
          <ProjectCard
            Icon={ClipboardSignatureIcon}
            title={t("projectChat")}
            description={t("projectChatDescription")}
          />
        </Link>

        <Link
          className="block"
          href={buildProjectUrl({
            orgId: org.id,
            projectId,
            path: "/automations/outcome",
          })}
        >
          <ProjectCard
            Icon={ToolBoxIcon}
            title={t("projectRunAutomation")}
            description={t("projectRunAutomationDescription")}
          />
        </Link>

        {isRisksAndOpportunitiesFeatureEnabled(org) && (
          <Link
            className="block"
            href={buildProjectUrl({
              orgId: org.id,
              projectId,
              path: "/RisksAndOpportunities",
            })}
          >
            <ProjectCard
              Icon={RiskRegisterIcon}
              title={t("projectRisksAndOpportunities")}
              description={t("projectRisksAndOpportunitiesDescription")}
            />
          </Link>
        )}

        {isSingleProjectCompareFeatureEnabled(org) && (
          <Link
            className="block"
            href={buildProjectUrl({
              orgId: org.id,
              projectId,
              path: "/Risk-Assistant-Internal-Compare",
            })}
          >
            <ProjectCard
              Icon={DocsCompareIcon}
              title={t("projectCompare")}
              description={t("projectCompareDescription")}
            />
          </Link>
        )}
      </div>
    </div>
  );
}

export default ProjectToolCards;
