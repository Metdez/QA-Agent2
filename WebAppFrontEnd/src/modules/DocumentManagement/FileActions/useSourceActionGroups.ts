"use client";

import {
  deleteDocument,
  DocumentItem,
} from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import {
  DocumentSource,
  SourceKind,
} from "@/modules/document/DocumentTree/types";
import { useQueryClient } from "@tanstack/react-query";
import { SquareArrowOutUpRight, TrashIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

export type SourceActionConfirm = {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
};

export type SourceAction = {
  actionType: "delete_file" | "manage_integration";
  label: string;
  icon: typeof TrashIcon;
  variant: "default" | "destructive";
  onClick: () => void | Promise<void>;
  confirm?: SourceActionConfirm;
};

export type SourceActionsGroup = {
  source: DocumentSource | undefined;
  label: string;
  actions: SourceAction[];
};

export const useSourceActionGroups = ({
  file,
  orgId,
  projectId,
  origins,
}: {
  file: DocumentItem;
  orgId: string;
  projectId: string;
  origins: DocumentSource[];
}): SourceActionsGroup[] => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useTranslations("fileManager.actions");
  const tGlobal = useTranslations();

  const getDocumentIdForSource = (source: DocumentSource) => {
    return file.documentVersions.find(
      (version) =>
        version.origin.kind === source.kind &&
        version.origin.integrationId === source.integrationId,
    )?.documentId;
  };

  const buildActionsForSource = (
    kind: SourceKind,
    documentId?: string,
  ): SourceAction[] => {
    if (!documentId) return [];

    if (kind === SourceKind.ENLAYE) {
      return [
        {
          actionType: "delete_file",
          label: t("deleteFile"),
          icon: TrashIcon,
          variant: "destructive",
          confirm: {
            title: t("deleteFile"),
            description: tGlobal("confirmDelete", { name: file.path }),
            confirmLabel: t("deleteFile"),
            cancelLabel: tGlobal("cancel"),
          },
          onClick: async () => {
            await deleteDocument(orgId, projectId, documentId, {
              sourceKind: kind,
            });

            queryClient.invalidateQueries({
              queryKey: ["projectDocuments", orgId, projectId],
            });
          },
        },
      ];
    }

    return [
      {
        actionType: "manage_integration",
        label: t("manageIntegration"),
        icon: SquareArrowOutUpRight,
        variant: "default",
        onClick: () => {
          router.push(`/${orgId}/projects/connect-projects`);
        },
      },
    ];
  };

  if (origins.length === 0) {
    const documentId = file.documentVersions[0]?.documentId;

    return [
      {
        source: undefined,
        label: "Enlaye",
        actions: buildActionsForSource(SourceKind.ENLAYE, documentId),
      },
    ];
  }

  return origins.map((source) => {
    const documentId = getDocumentIdForSource(source);

    return {
      source,
      label: source.label ?? "",
      actions: buildActionsForSource(source.kind, documentId),
    };
  });
};
