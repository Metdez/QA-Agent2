"use client";

import {
  RegisteredReleaseArticle,
  ReleaseRegisterPageLayout,
} from "@/components/releases/release-register-ui";
import { RELEASE_REGISTER } from "@/lib/release-register";
import { Megaphone } from "lucide-react";
import { useTranslations } from "next-intl";

export default function ReleaseInformationPage() {
  const t = useTranslations("releaseInformation");

  return (
    <ReleaseRegisterPageLayout
      variant="marketing"
      heroIcon={Megaphone}
      title={t("pageTitle")}
      description={t("pageDescription")}
      backLabel={t("backToResources")}
    >
      {RELEASE_REGISTER.map((release) => (
        <RegisteredReleaseArticle
          key={release.id}
          release={release}
          variant="marketing"
        />
      ))}
    </ReleaseRegisterPageLayout>
  );
}
