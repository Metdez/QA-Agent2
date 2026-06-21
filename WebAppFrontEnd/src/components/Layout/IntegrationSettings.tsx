"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { generateAuthUrl as generateAutodeskAuthUrl } from "@/modules/autodesk/tokens/tokens-expiration";
import { generateAuthUrl as generateMicrosoftAuthUrl } from "@/modules/microsoft/tokens/tokens";
import { useClerk } from "@clerk/nextjs";
import { ExternalLink, SquareArrowOutUpRight, Unlink } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AutodeskLogo } from "../icons/AutodeskLogo";
import { ProcoreLogo } from "../icons/ProcoreLogo";
import { SharepointLogo } from "../icons/SharepointLogo";

export { IntegrationSettings };

type IntegrationSettingsProps = {
  activeIntegrations: {
    autodesk: boolean;
    microsoft: boolean;
  };
  orgId: string;
};

type LoadingState = "none" | "autodesk" | "microsoft";

const IntegrationSettings: React.FC<IntegrationSettingsProps> = ({
  activeIntegrations,
  orgId,
}) => {
  const router = useRouter();
  const t = useTranslations("integrations");
  const [loading, setLoading] = useState<LoadingState>("none");

  const handleDisconnect = async (integration: "autodesk" | "microsoft") => {
    setLoading(integration);
    const res = await fetch(`/auth/${integration}/disconnect`, {
      method: "DELETE",
    });
    if (res.ok) router.refresh();
    else console.error("Failed to disconnect integration", { integration });
    setLoading("none");
  };

  const initiateAuth = (integration: "autodesk" | "microsoft") => {
    const state = encodeURIComponent(
      window.location.pathname + window.location.search,
    );

    const authUrl =
      integration === "autodesk"
        ? generateAutodeskAuthUrl(state)
        : generateMicrosoftAuthUrl(state);
    window.location.href = authUrl;
  };

  return (
    <div>
      <h1 className="mb-6 text-[17px] font-semibold">{t("title")}</h1>

      <IntegrationCard
        name={t("autodesk.name")}
        orgId={orgId}
        description={
          activeIntegrations.autodesk
            ? t("autodesk.connectedDescription")
            : t("autodesk.disconnectedDescription")
        }
        logo={
          <div className="relative inline-block">
            <AutodeskLogo />
          </div>
        }
        buttonText={
          loading === "autodesk"
            ? t("disconnecting")
            : activeIntegrations.autodesk
              ? t("disconnect")
              : t("connect")
        }
        onClick={
          activeIntegrations.autodesk
            ? () => handleDisconnect("autodesk")
            : () => initiateAuth("autodesk")
        }
        isConnected={activeIntegrations.autodesk}
      />

      <IntegrationCard
        name={t("microsoft.name")}
        orgId={orgId}
        description={
          activeIntegrations.microsoft
            ? t("microsoft.connectedDescription")
            : t("microsoft.disconnectedDescription")
        }
        logo={<SharepointLogo />}
        buttonText={
          loading === "microsoft"
            ? t("disconnecting")
            : activeIntegrations.microsoft
              ? t("disconnect")
              : t("connect")
        }
        onClick={
          activeIntegrations.microsoft
            ? () => handleDisconnect("microsoft")
            : () => initiateAuth("microsoft")
        }
        isConnected={activeIntegrations.microsoft}
      />

      <IntegrationCard
        name={t("procore.name")}
        orgId={orgId}
        description={t("comingSoon")}
        logo={<ProcoreLogo />}
        buttonText={t("notAvailable")}
        disabled
      />

      <IntegrationCard
        name={t("ineight.name")}
        orgId={orgId}
        description={t("comingSoon")}
        logo={
          <Image
            width={28}
            height={28}
            src="/images/ineight.png"
            alt="InEight"
            className="h-7 w-7"
          />
        }
        buttonText={t("notAvailable")}
        disabled
      />

      <IntegrationCard
        name={t("fieldwire.name")}
        orgId={orgId}
        description={t("comingSoon")}
        logo={
          <Image
            width={28}
            height={28}
            src="/images/fieldwire.png"
            alt="Fieldwire"
            className="h-7 w-7"
          />
        }
        buttonText={t("notAvailable")}
        disabled
      />

      <IntegrationCard
        name={t("smartsheet.name")}
        orgId={orgId}
        description={t("comingSoon")}
        logo={
          <Image
            width={28}
            height={28}
            src="/images/smartsheet.png"
            alt="Smartsheet"
            className="h-7 w-7"
          />
        }
        buttonText={t("notAvailable")}
        disabled
      />
    </div>
  );
};

const IntegrationCard = ({
  name,
  description,
  logo,
  buttonText,
  disabled = false,
  onClick,
  isConnected = false,
  orgId,
}: {
  name: string;
  description: string;
  logo: React.ReactNode;
  buttonText: string;
  disabled?: boolean;
  onClick?: () => void;
  isConnected?: boolean;
  orgId: string;
}) => {
  const router = useRouter();
  const { closeUserProfile } = useClerk();

  const handleManage = () => {
    router.push(`/${orgId}/projects/connect-projects`);
    closeUserProfile?.();
  };

  return (
    <div className="mb-4">
      {/* Main Card */}
      <div className="flex flex-col rounded-lg border border-gray-200 bg-white p-4">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <div className="flex w-full items-center gap-3 sm:w-auto">
            <div className="flex h-10 w-10 items-center justify-center">
              {logo}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="font-medium text-gray-900">{name}</p>
                {isConnected && (
                  <span className="h-3 w-3 rounded-full bg-green-500" />
                )}
              </div>

              <p className="text-sm text-gray-500">{description}</p>
              {isConnected && (
                <Button
                  variant="link"
                  size="sm"
                  onClick={handleManage}
                  className="flex gap-1 text-sm text-blue-500 hover:underline w-fit !py-0 !px-0 h-auto m-0"
                >
                  <span>Manage</span>
                  <SquareArrowOutUpRight className="!h-3 !w-3" />
                </Button>
              )}
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
            {/* Main action button */}
            <Button
              onClick={onClick}
              disabled={disabled}
              className={cn(
                "w-full justify-center px-4 py-2 text-sm sm:w-auto",
                isConnected
                  ? "bg-red-600 text-white hover:bg-red-700"
                  : disabled
                    ? ""
                    : "bg-[#1e4c7b] text-white hover:bg-[#112c48]",
              )}
            >
              {buttonText}
              {!disabled &&
                (!isConnected ? (
                  <ExternalLink className="ml-2 h-4 w-4" />
                ) : (
                  <Unlink className="ml-2 h-4 w-4" />
                ))}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
