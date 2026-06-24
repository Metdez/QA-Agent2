"use client";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useState } from "react";
import CreateProjectForm from "./create-project-form";

export default function CreateProjectModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations();
  const params = useParams();
  const orgId = Array.isArray(params?.org) ? params.org[0] : params?.org;

  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!orgId) return null;

  return (
    <>
      <AlertDialog open={open} onOpenChange={onClose}>
        <AlertDialogContent className="flex max-h-[90vh] flex-col gap-0">
          <AlertDialogHeader className="pb-2">
            <AlertDialogTitle>{t("createProject")}</AlertDialogTitle>
          </AlertDialogHeader>
          <Separator />
          <CreateProjectForm
            orgId={orgId}
            onSuccess={onClose}
            onCancel={() => setConfirmOpen(true)}
          />
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmExitTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("confirmExitDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              {t("no")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmOpen(false);
                onClose();
              }}
            >
              {t("yes")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
