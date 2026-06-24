"use client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

const StatusPopup = ({
  hasAccSession,
  hasMicrosoftSession,
}: {
  hasAccSession: boolean;
  hasMicrosoftSession: boolean;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const t = useTranslations("integrations.integrationStatus");

  useEffect(() => {
    const showAgain = localStorage.getItem("showStatusPopupAgain") !== "false";

    if (showAgain && (!hasAccSession || !hasMicrosoftSession)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsOpen(true);
    }
  }, [hasAccSession, hasMicrosoftSession]);

  const closePopup = () => {
    setIsOpen(false);
  };

  const dontShowAgain = () => {
    localStorage.setItem("showStatusPopupAgain", "false");
    setIsOpen(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={closePopup}>
      <DialogContent className="max-h-[80vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            {t("title")}
          </DialogTitle>
        </DialogHeader>
        <DialogDescription>
          {!hasAccSession && !hasMicrosoftSession
            ? t("description")
            : hasAccSession && !hasMicrosoftSession
              ? t("sharepointDescription")
              : !hasAccSession && hasMicrosoftSession
                ? t("autodeskDescription")
                : t("description")}
        </DialogDescription>
        <DialogFooter className="flex justify-end">
          <input type="checkbox" id="showAgain" onChange={dontShowAgain} />
          <label htmlFor="showAgain">{t("dontShowAgain")}</label>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default StatusPopup;
