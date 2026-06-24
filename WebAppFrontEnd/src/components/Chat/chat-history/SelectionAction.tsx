"use client";

import { SessionIndexItem } from "@/components/Layout/Chat/ProjectChat";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useState } from "react";
import DeleteMultipleSessionsModal from "./DeleteMultipleSessionsModal";

interface SelectionActionsProps {
  selectedSessions: SessionIndexItem[];
  onSelectionClear: () => void;
}

export function SelectionActions({
  selectedSessions,
  onSelectionClear,
}: SelectionActionsProps) {
  const t = useTranslations();
  const { org, project } = useParams<{ org: string; project: string }>();
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="flex justify-between items-center gap-4">
      <span>
        {selectedSessions.length}{" "}
        {t("selectedChats", { count: selectedSessions.length })}
      </span>
      <div className="flex gap-3">
        <Button
          variant="destructive"
          className="text-white"
          onClick={() => setIsModalOpen(true)}
        >
          {t("deleteSelected")}
        </Button>
      </div>

      <DeleteMultipleSessionsModal
        orgId={org}
        projectId={project}
        sessions={selectedSessions}
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onDeleted={() => {
          onSelectionClear();
        }}
      />
    </div>
  );
}
