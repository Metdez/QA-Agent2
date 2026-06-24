"use client";

import { deleteFieldEvent } from "@/app/api/orgs/[orgId]/projects/[projectId]/field-events/api";
import { ConfirmPopup } from "@/components/confirm-popup";
import { Button } from "@/components/ui/button";
import { buildProjectUrl } from "@/lib/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface DeleteFieldEventButtonProps {
  eventId: string;
  orgId: string;
  projectId: string;
  eventTitle?: string;
  className?: string;
}

export function DeleteFieldEventButton({
  eventId,
  orgId,
  projectId,
  eventTitle,
  className,
}: DeleteFieldEventButtonProps) {
  const [showModal, setShowModal] = useState(false);
  const t = useTranslations();
  const router = useRouter();

  const handleConfirm = async () => {
    await deleteFieldEvent(orgId, projectId, eventId);
    router.push(buildProjectUrl({ orgId, projectId, path: "/FieldEventLog" }));
  };

  return (
    <>
      <Button
        variant="destructive"
        className={className}
        onClick={() => setShowModal(true)}
      >
        {t("delete")}
      </Button>
      <ConfirmPopup
        open={showModal}
        onOpenChange={setShowModal}
        title={t("deleteFieldEventTitle")}
        description={
          eventTitle
            ? `${t("deleteFieldEventConfirmation")}\n\n“${eventTitle}”`
            : t("deleteFieldEventConfirmation")
        }
        confirmLabel={t("delete")}
        cancelLabel={t("deleteChatSessionCancel")}
        onConfirm={handleConfirm}
      />
    </>
  );
}
