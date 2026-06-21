"use client";

import type { ConfirmUploadOutput } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import * as documentApi from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { INCOMPATIBLE_FILE_REASON } from "@/db/schema";
import {
  notifyIncompatibleFiles,
  notifyRejectedFiles,
} from "@/modules/document/notifyFileUploadIssues";
import { removeLeadingDotsAndSlashes } from "@/utils/removeLeadingDotsAndSlashes";
import { wait } from "@/utils/wait";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { limitFunction } from "p-limit";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { calculateBufferChecksum } from "../document/calculateFileChecksum";
import {
  isPdfPasswordProtected,
  normalizeContentType,
} from "../document/passwordProtectedDocument";
import { validateFiles } from "./validateFiles";

export type UploadItem = {
  id: string;
  orgId: string;
  projectId: string;
  file: File;
  key: string;
  documentId?: string;
  versionId?: string;
  progress?: number;
  status: "IN_PROGRESS" | "ERROR" | "INCOMPATIBLE";
  error?: string;
};

interface UploadsContextType {
  uploads: UploadItem[];
  enqueueFiles: (
    orgId: string,
    projectId: string,
    currentPath: string[],
    files: File[],
    silent?: boolean,
  ) => void;
  hasUploads: boolean;
  hasActiveUploads: boolean;
  activeUploadsCount: number;
}

const UploadsContext = createContext<UploadsContextType | undefined>(undefined);

type ProcessFileArgs = {
  item: UploadItem;
  onIgnoreUpload: () => void;
  onProgress: (progress: number) => void;
  onError: (error: string) => void;
  /** Called when done. Receives confirm result when upload was performed; backend sets status (e.g. INCOMPATIBLE). */
  onComplete: (result?: ConfirmUploadOutput) => void;
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const processFileMock = async ({
  item,
  onProgress,
  onComplete,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onError,
}: ProcessFileArgs) => {
  const size = item.file.size;
  await wait(200);
  onProgress(0);
  await wait(400);

  let toUpload = size;
  while (toUpload > 0) {
    await wait(300);
    // if (Math.random() < 0.01) return onError("Whoops");
    toUpload -= 1024 * 512;
    onProgress(Math.min(((size - toUpload) / size) * 100, 100));
  }
  await wait(1000);
  onComplete();
};

const processFile = async ({
  item,
  onIgnoreUpload,
  onProgress,
  onError,
  onComplete,
}: ProcessFileArgs) => {
  try {
    // 1) Calculate checksum for deduplication
    onProgress(0);

    const buffer = await item.file.arrayBuffer();
    const checksum = await calculateBufferChecksum(buffer);

    const isPdf =
      normalizeContentType(item.file.type || "application/octet-stream") ===
      "application/pdf";

    const incompatibilityReason =
      isPdf && (await isPdfPasswordProtected(new Uint8Array(buffer)))
        ? INCOMPATIBLE_FILE_REASON.passwordProtected
        : undefined;

    // 2) init - check if file already exists
    const { uploadUrl, documentId, documentVersionId } =
      await documentApi.createDocumentVersion(item.orgId, item.projectId, {
        path: item.key,
        size: item.file.size,
        contentType: item.file.type || "application/octet-stream",
        checksum,
      });

    // If file already exists (deduplication), skip upload and completion
    if (!uploadUrl) {
      onProgress(100);
      onComplete();
      return;
    }

    // 3) upload with progress
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.upload.onprogress = (e) => {
        if (!e.lengthComputable) return;
        const progress = Math.round((e.loaded / e.total) * 100);
        onProgress(progress);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error(`Upload failed with status ${xhr.status}`));
      };
      xhr.onerror = () => reject(new Error("Network error during upload"));
      xhr.open("PUT", uploadUrl);
      xhr.send(item.file);
    });

    // 4) confirm upload
    const confirmResult = await documentApi.confirmVersionUpload(
      item.orgId,
      item.projectId,
      documentId,
      documentVersionId,
      incompatibilityReason,
    );

    onComplete(confirmResult);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    onError(message);
  }
};

const throttledProcessFile = limitFunction(processFile, {
  concurrency: 10,
});

type ExtendedFile = File & {
  /** can sometimes be an empty string */
  webkitRelativePath?: string;
  path?: string;
  relativePath?: string;
};

export function UploadsProvider({ children }: { children: React.ReactNode }) {
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const queryClient = useQueryClient();
  const t = useTranslations("fileManager");

  const hasHadUploads = useRef(false);
  const activeUploadsCount = useMemo(
    () => uploads.filter((u) => u.status === "IN_PROGRESS").length,
    [uploads],
  );
  const hasActiveUploads = !!activeUploadsCount;
  const hasUploads = !!uploads.length;

  // Warning about leaving or reloading while uploading
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();

    if (hasActiveUploads) {
      hasHadUploads.current = true;
      window.addEventListener("beforeunload", handleBeforeUnload);
      return () =>
        window.removeEventListener("beforeunload", handleBeforeUnload);
    }

    if (hasHadUploads.current) {
      hasHadUploads.current = false;
      if (hasUploads) toast.warning(t("someFilesFailedToUpload"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasActiveUploads]);

  const enqueueFiles = useCallback(
    (
      orgId: string,
      projectId: string,
      currentPath: string[],
      files: File[],
      silent?: boolean,
    ) => {
      const { rejectedFiles, filesToUpload } = validateFiles(files);

      if (rejectedFiles.length > 0) {
        notifyRejectedFiles(
          { orgId, projectId },
          rejectedFiles.map((f) => ({
            name: f.file.name,
            reason: t(f.reason),
          })),
        ).catch((error) => {
          console.error("Failed to send rejection notification", error);
        });
      }

      if (filesToUpload.length === 0) {
        return;
      }

      const newItems: UploadItem[] = filesToUpload.map((file) => {
        const extFile = file as ExtendedFile;
        const itemPath = removeLeadingDotsAndSlashes(
          extFile.path ||
            extFile.relativePath ||
            extFile.webkitRelativePath ||
            extFile.name,
        );

        const key = removeLeadingDotsAndSlashes(
          `${currentPath.join("/")}/${itemPath}`,
        ).normalize("NFC"); // AWS Batch only supports this encoding

        return {
          id: `up_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
          orgId,
          projectId,
          file,
          key,
          status: "IN_PROGRESS",
        };
      });

      setUploads((prev) => [...prev, ...newItems]);

      const refreshFileTree = () =>
        queryClient.invalidateQueries({
          queryKey: ["projectDocuments", orgId, projectId],
        });

      // Track completed uploads for batch notifications (incompatibility from backend response)
      let completedCount = 0;
      const completedIncompatible: { name: string; reason: string }[] = [];

      newItems.forEach(async (item) => {
        const updateUploadItem = (newProps: Partial<UploadItem>) =>
          setUploads((prev) =>
            prev.map((u) => (u.id === item.id ? { ...u, ...newProps } : u)),
          );
        const removeUploadItem = () =>
          setUploads((prev) => prev.filter((u) => u.id !== item.id));

        await throttledProcessFile({
          item,
          onIgnoreUpload: () => removeUploadItem(),
          onProgress: (progress) => updateUploadItem({ progress }),
          onError: (error) => updateUploadItem({ error, status: "ERROR" }),
          onComplete: (result) => {
            completedCount++;

            if (result?.status === "INCOMPATIBLE" && result.error) {
              completedIncompatible.push({
                name: item.file.name,
                reason: t(result.error),
              });
            }

            // Remove from upload list
            removeUploadItem();
            refreshFileTree();

            // When all files are done, send notifications
            if (completedCount === newItems.length) {
              if (completedIncompatible.length > 0) {
                notifyIncompatibleFiles(
                  { orgId, projectId },
                  completedIncompatible,
                ).catch((error) => {
                  console.error(
                    "Failed to send incompatible notification",
                    error,
                  );
                });
              }

              const processingCount =
                newItems.length - completedIncompatible.length;
              if (processingCount > 0 && !silent) {
                toast.success(
                  t("filesBeingProcessed", { count: processingCount }),
                );
              }
            }
          },
        });
      });
    },
    [queryClient, t],
  );

  return (
    <UploadsContext.Provider
      value={{
        uploads,
        hasUploads,
        enqueueFiles,
        hasActiveUploads,
        activeUploadsCount,
      }}
    >
      {children}
    </UploadsContext.Provider>
  );
}

export function useUploads() {
  const context = useContext(UploadsContext);
  if (context === undefined) {
    throw new Error("useUploads must be used within an UploadsProvider");
  }
  return context;
}

// Hook for a specific project's context
export function useProjectUploads(
  orgId: string,
  projectId: string,
  currentPath: string[],
) {
  const {
    uploads,
    enqueueFiles: globalEnqueue,
    hasActiveUploads,
    activeUploadsCount,
  } = useUploads();

  const projectUploads = uploads.filter(
    (u) => u.orgId === orgId && u.projectId === projectId,
  );

  const enqueueFiles = useCallback(
    (files: File[], silent?: boolean) => {
      globalEnqueue(orgId, projectId, currentPath, files, silent);
    },
    [globalEnqueue, orgId, projectId, currentPath],
  );

  return {
    uploads: projectUploads,
    enqueueFiles,
    hasActiveUploads,
    activeUploadsCount,
  };
}
