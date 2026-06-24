"use client";

import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { useDropzone } from "react-dropzone";

export type DocumentDropzoneProps = {
  onFilesSelected: (files: File[]) => void;
  className?: string;
};

export function DocumentDropzone({
  onFilesSelected,
  className,
}: DocumentDropzoneProps) {
  const t = useTranslations("fileManager");

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (!acceptedFiles.length) return;
      onFilesSelected(acceptedFiles);
    },
    [onFilesSelected],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: true,
    noClick: true,
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "text-muted-foreground w-full rounded-md border border-dashed border-border bg-card/80 px-4 py-8 text-sm transition-colors",
        isDragActive && "border-muted-foreground bg-muted/50",
        className,
      )}
    >
      <input {...getInputProps()} />
      <div className="text-center">
        <span>{t("dropFiles")}</span>
      </div>
    </div>
  );
}
