"use client";

import {
  RegisteredReleaseArticle,
  ReleaseRegisterPageLayout,
} from "@/components/releases/release-register-ui";
import { RELEASE_REGISTER } from "@/lib/release-register";
import { ScrollText } from "lucide-react";
import { useTranslations } from "next-intl";

export default function ChangelogPage() {
  const t = useTranslations("changeLog");

  return (
    <ReleaseRegisterPageLayout
      variant="changelog"
      heroIcon={ScrollText}
      title={t("pageTitle")}
      description={t("pageDescription")}
      backLabel={t("backToResources")}
    >
      {RELEASE_REGISTER.map((release) => (
        <RegisteredReleaseArticle
          key={release.id}
          release={release}
          variant="changelog"
        />
      ))}
    </ReleaseRegisterPageLayout>
  );
}
