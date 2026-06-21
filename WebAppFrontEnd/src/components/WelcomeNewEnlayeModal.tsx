"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FC } from "react";

export const WelcomeNewEnlayeModal: FC<{
  initiallyOpen: boolean;
  releaseName: string;
}> = ({ initiallyOpen, releaseName }) => {
  const t = useTranslations("welcomeNewEnlaye");
  const params = useParams<{ org?: string }>();
  const orgSlug = typeof params.org === "string" ? params.org : "";
  const [open, setOpen] = useState(initiallyOpen);

  if (!initiallyOpen) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-x-hidden sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            {t("title", { releaseName })}
          </DialogTitle>
          <DialogDescription className="text-base">
            {t("description")}
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-w-0 w-full flex-col gap-3">
          <Link
            href={orgSlug ? `/${orgSlug}/changelog` : "/"}
            className="text-primary inline-flex min-w-0 max-w-full items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
            onClick={() => setOpen(false)}
          >
            <span className="min-w-0 break-words">{t("changeLogLink")}</span>
            <ArrowRight className="size-4 shrink-0" aria-hidden />
          </Link>
          <Button
            type="button"
            className="w-full shrink-0"
            onClick={() => setOpen(false)}
          >
            {t("continue")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
