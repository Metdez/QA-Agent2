import {
  isPastProjectsSearchFeatureEnabled,
  isProcedureAssistantFeatureEnabled,
  isRisksAndOpportunitiesFeatureEnabled,
  isSingleProjectCompareFeatureEnabled,
} from "@/lib/featureFlags";
import { buildOrgUrl, buildProjectUrl } from "@/lib/navigation";
import { BoltIcon } from "@heroicons/react/24/outline";
import { FileSearch, House } from "lucide-react";
import { HTMLAttributeAnchorTarget } from "react";
import { ClipboardSignatureIcon } from "../icons/ClipboardSignatureIcon";
import { ConstructionHelmetIcon } from "../icons/ConstructionHelmetIcon";
import { DocsCompareIcon } from "../icons/DocsCompareIcon";
import { DocumentsIcon } from "../icons/DocumentsIcon";
import { FolderCogIcon } from "../icons/FolderCogIcon";
import { RiskRegisterIcon } from "../icons/RiskRegisterIcon";
import { ToolBoxIcon } from "../icons/ToolBoxIcon";
import { AutomationNavSubItems } from "./Automations/AutomationNavSubItems";
import { Chats } from "./Chat/ProjectChat";

export { generateSidebarItems };
export type { Navigation, NavItem };

interface NavItem {
  id: string;
  name: string;
  badge?: string;
  LeftIcon?: React.ComponentType;
  RightIcon?: React.ComponentType;
  url: string;
  partial?: boolean;
  subItems?: () => React.ReactNode;
  hidden?: boolean;
  _target?: HTMLAttributeAnchorTarget;
  inverseIcon?: boolean;
}

interface Navigation {
  project: NavItem[];
  // personal: NavItem[];
  company: NavItem[];
}

const generateSidebarItems = (
  org: { id: string; isInternal: boolean; name: string },
  project: { id: string; name: string } | undefined,
  lastProject: { id: string; name: string } | undefined,
  t: (key: string, values?: Record<string, string>) => string,
): Navigation => {
  const orgId = org.id;
  const projectId = project?.id;
  const projectNavItems = (): NavItem[] => {
    if (!projectId) return [];
    const id = projectId;
    return [
      {
        id: "orgHome",
        name: t("orgHome", { orgName: org.name }),
        url: buildOrgUrl(orgId, ""),
        RightIcon: House,
      },
      {
        id: "projectHome",
        name: project?.name ?? "",
        LeftIcon: FolderCogIcon,
        url: buildProjectUrl({
          orgId,
          projectId: id,
        }),
      },
      {
        id: "projectDocuments",
        name: t("projectDocuments"),
        LeftIcon: DocumentsIcon,
        url: buildProjectUrl({
          orgId,
          projectId: id,
          path: "/DocumentManagement",
        }),
      },
      {
        id: "fieldEventLog",
        name: t("fieldEventLog"),
        badge: "Beta",
        LeftIcon: ConstructionHelmetIcon,
        url: buildProjectUrl({
          orgId,
          projectId: id,
          path: "/FieldEventLog",
        }),
        partial: true,
      },
      {
        id: "projectChat",
        name: t("projectChat"),
        LeftIcon: ClipboardSignatureIcon,
        url: buildProjectUrl({
          orgId,
          projectId: id,
          path: "/ProjectChat",
        }),
        subItems: () => <Chats orgId={orgId} projectId={id} />,
      },
      {
        id: "automations",
        name: t("automate"),
        LeftIcon: ToolBoxIcon,
        url: buildProjectUrl({
          orgId,
          projectId: id,
          path: "/automations",
        }),
        partial: true,
        subItems: () => <AutomationNavSubItems orgId={orgId} projectId={id} />,
      },
      {
        id: "risksAndOpportunitiesPage",
        name: t("risksAndOpportunitiesPage"),
        badge: "Beta",
        LeftIcon: RiskRegisterIcon,
        url: buildProjectUrl({
          orgId,
          projectId: id,
          path: "/RisksAndOpportunities",
        }),
        hidden: !isRisksAndOpportunitiesFeatureEnabled(org),
      },
      {
        id: "singleProjectCompare",
        name: t("singleProjectCompare"),
        LeftIcon: DocsCompareIcon,
        url: buildProjectUrl({
          orgId,
          projectId: id,
          path: "/Risk-Assistant-Internal-Compare",
        }),
        hidden: !isSingleProjectCompareFeatureEnabled(org),
      },
    ];
  };

  return {
    project: projectNavItems(),
    // personal: [
    //   {
    //     id: "personalDocuments",
    //     name: t("personalDocuments"),
    //     logo: FileText,
    //     url: "unimplemented",
    //   },
    // ],
    company: [
      ...(lastProject
        ? [
            {
              id: "projectHome",
              name: lastProject.name,
              RightIcon: FolderCogIcon,
              url: buildProjectUrl({
                orgId,
                projectId: lastProject.id,
              }),
            } satisfies NavItem,
          ]
        : []),
      {
        id: "home",
        name: t("orgHome", { orgName: org.name }),
        LeftIcon: House,
        url: buildOrgUrl(orgId, "/projects"),
      },
      {
        id: "buildAutomation",
        name: t("automate"),
        LeftIcon: ToolBoxIcon,
        url: buildOrgUrl(orgId, "/automations"),
      },
      {
        id: "procedureAssistant",
        name: t("procedureAssistant"),
        LeftIcon: BoltIcon,
        url: buildOrgUrl(orgId, "/Risk-Assistant-Procedures"),
        hidden: !isProcedureAssistantFeatureEnabled(org),
      },
      {
        id: "pastProjectsSearch",
        name: t("pastProjectsSearch"),
        LeftIcon: FileSearch,
        url: buildOrgUrl(orgId, "/Risk-Assistant-REX"),
        hidden: !isPastProjectsSearchFeatureEnabled(org),
      },
    ],
  };
};
