"use client";

import { NotificationBell } from "@/components/Notifications/NotificationBell";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { Organization, Project } from "@/db";
import { buildOrgUrl, buildProjectUrl } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { AutodeskSession } from "@/modules/autodesk/tokens/tokens-expiration";
import { useUploads } from "@/modules/DocumentManagement/UploadsContext";
import { MicrosoftSession } from "@/modules/microsoft/tokens/tokens";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { ArrowRightLeft, Bell, PanelLeft, PanelLeftDashed } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useMemo } from "react";
import { GlobalUploadIndicator } from "../GlobalUploadIndicator";
import LanguageSelector from "../LanguageSelector";
import { NotificationPreferencesForm } from "../Notifications/NotificationPreferencesForm";
import { getProjectToolFromPath } from "./getProjectToolFromPath";
import { IntegrationSettings } from "./IntegrationSettings";
import { IntegrationStatus } from "./IntegrationStatus/IntegrationStatus";
import { NavbarDropdown } from "./NavbarDropdown";

export { Navbar };

export interface NavbarProps {
  orgs: { id: string; name: string }[];
  projects: Project[];
  org: Organization; // to use isInternal
  activeIntegrations: {
    autodesk?: AutodeskSession;
    microsoft?: MicrosoftSession;
  };
  className?: string;
}

const Navbar: React.FC<NavbarProps> = ({
  orgs,
  org,
  projects,
  activeIntegrations,
  className,
}) => {
  const { toggleSidebar, isMobile, open } = useSidebar();
  const t = useTranslations();
  const locale = useLocale();
  const params = useParams();
  const path = usePathname();

  const project = projects.find((p) => p.id === params.project);
  const currentProjectTool = useMemo(() => {
    if (!org || !project) return undefined;
    return getProjectToolFromPath(org.id, project.id, path);
  }, [org, project, path]);

  const { hasUploads } = useUploads();

  if (!org) return null;

  return (
    <header
      className={cn(
        "bg-navbar-foreground fixed top-0 z-20 border-gray-200 flex w-full flex-row items-center justify-between gap-2 px-1",
        className,
      )}
    >
      <div className="flex flex-1 flex-row">
        <Button
          variant="ghost"
          size="icon"
          className="hover:bg-navbar-foreground flex text-white hover:text-gray-200"
          onClick={toggleSidebar}
        >
          {open ? (
            <PanelLeft className="size-5" />
          ) : (
            <PanelLeftDashed className="size-5" />
          )}
        </Button>

        <div className="hidden items-center gap-2 md:flex">
          <NavbarDropdown
            currentLabel={org.name || t("selectOrganization")}
            currentHref={buildOrgUrl(org.id, "/")}
            items={orgs.map((orgOption) => ({
              id: orgOption.id,
              label: orgOption.name,
              href: buildOrgUrl(orgOption.id, "/"),
              isActive: orgOption.id === org.id,
            }))}
            searchPlaceholder={t("searchByName")}
            noResultsLabel={t("noResults")}
          />
          <span className="text-gray-200 text-sm">/</span>
          <NavbarDropdown
            currentLabel={project?.displayName || t("selectProject")}
            currentHref={
              project
                ? buildProjectUrl({
                    orgId: org.id,
                    projectId: project.id,
                  })
                : buildOrgUrl(org.id, "/")
            }
            items={projects.map((p) => ({
              id: p.id,
              label: p.displayName,
              href: buildProjectUrl({
                orgId: org.id,
                projectId: p.id,
                path: currentProjectTool && `/${currentProjectTool}`,
              }),
              isActive: p.id === project?.id,
            }))}
            searchPlaceholder={t("searchByName")}
            noResultsLabel={t("noResults")}
            minItemsForDropdown={1}
          />
        </div>
      </div>
      <Link href={buildOrgUrl(org.id, "/")}>
        <Image
          src="/images/EnlayeLogoWhite.png"
          alt="Enlaye Logo"
          width={isMobile ? 100 : 120}
          height={isMobile ? 30 : 35}
          priority
          className="object-contain"
        />
      </Link>
      <div className="flex flex-1 items-center justify-end gap-4">
        {/* This if from figma, but I didn't have full info what will be here, so for now this is commented out */}
        {/* <Button variant="ghost" size="icon">
            <GitFork className="h-5 w-5 text-white" />
          </Button>
          <Button variant="ghost" size="icon">
            <Bell className="h-5 w-5 text-white" />
          </Button>

          <Separator orientation="vertical" />

          <span className="italic text-white">Enlaye Demo</span>

          <Avatar>
            <AvatarFallback>
              <div className="flex justify-center pt-[2px]">
                <User className="text-white" />
              </div>
            </AvatarFallback>
          </Avatar> */}
        <Show when="signed-out">
          <SignInButton mode="modal">
            <button className="rounded-sm bg-white px-4 py-2 text-blue-500">
              {t("signIn")}
            </button>
          </SignInButton>
        </Show>
        <Show when="signed-in">
          <div className="flex items-center space-x-3 text-sm font-medium">
            <IntegrationStatus
              project={project}
              autodeskSession={activeIntegrations.autodesk}
              microsoftSession={activeIntegrations.microsoft}
            />

            <Link
              href={buildOrgUrl(org.id, "/resources")}
              className="hidden text-white transition-colors hover:text-gray-200 md:inline"
            >
              {t("resources.title")}
            </Link>

            {hasUploads && <GlobalUploadIndicator />}

            <NotificationBell />

            {/* Languages */}
            <div className="hidden items-center md:flex">
              <LanguageSelector />
            </div>

            <div className="hidden h-6 border-l border-gray-400 md:inline" />

            <UserButton key={locale}>
              <UserButton.UserProfilePage
                label={t("integrations.title")}
                labelIcon={<ArrowRightLeft className="h-4 w-4" />}
                url="integrations"
              >
                <IntegrationSettings
                  activeIntegrations={{
                    autodesk: !!activeIntegrations.autodesk,
                    microsoft: !!activeIntegrations.microsoft,
                  }}
                  orgId={org.id}
                />
              </UserButton.UserProfilePage>
              <UserButton.UserProfilePage
                label={t("notifications.title")}
                labelIcon={<Bell className="h-4 w-4" />}
                url="notifications"
              >
                <NotificationPreferencesForm />
              </UserButton.UserProfilePage>
            </UserButton>
          </div>
        </Show>
      </div>
    </header>
  );
};
