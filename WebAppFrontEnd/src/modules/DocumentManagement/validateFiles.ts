export { getValidationStatus, validateFiles };

type ValidationStatus = { type: "rejected"; reason: string } | undefined;

type FileWithReason = {
  file: File;
  reason: string;
};

type ValidationResult = {
  rejectedFiles: FileWithReason[];
  filesToUpload: File[];
};

/**
 * Get validation status for a file.
 * Only rejects shadow and hidden files; compatibility (extension, size) is determined by the backend on confirm.
 */
const getValidationStatus = (file: File): ValidationStatus => {
  if (file.name.startsWith("~$")) {
    return { type: "rejected", reason: "shadowFile" };
  }
  if (file.name.startsWith(".")) {
    return { type: "rejected", reason: "hiddenFile" };
  }
  return undefined;
};

/**
 * Split files into rejected (don't upload) and files to upload.
 * Incompatibility is determined by the backend from the /confirm response status.
 */
const validateFiles = (files: File[]): ValidationResult => {
  return files.reduce(
    (acc, file) => {
      const status = getValidationStatus(file);
      if (status) {
        acc.rejectedFiles.push({ file, reason: status.reason });
      } else {
        acc.filesToUpload.push(file);
      }
      return acc;
    },
    { rejectedFiles: [], filesToUpload: [] } as ValidationResult,
  );
};
