"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useTranslations } from "next-intl";
import type { Project } from "@/db";
import { EditProjectForm } from "./EditProjectForm";

export { EditProjectSheet };

const EditProjectSheet: React.FC<{
  project: Project;
  open: boolean;
  onClose: () => void;
}> = ({ project, open, onClose }) => {
  const t = useTranslations();

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="flex w-full flex-col gap-4 p-6 sm:max-w-lg overflow-hidden">
        <SheetHeader className="p-0 pb-2">
          <SheetTitle>{t("editProject")}</SheetTitle>
          <SheetDescription>{t("editProjectDescription")}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto -mx-6 px-6">
          <EditProjectForm
            project={project}
            onSuccess={onClose}
            onCancel={onClose}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
};
