import {
  INCOMPATIBLE_FILE_REASON,
  type IncompatibleFileReason,
} from "@/db/schema";
import { normalizeContentType } from "./passwordProtectedDocument";

export const MAX_FILE_SIZE = 100 * 1024 * 1024;

const SUPPORTED_CONTENT_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.oasis.opendocument.text",
  "application/vnd.oasis.opendocument.spreadsheet",
  "application/msword",
  "application/rtf",
  "text/plain",
  "text/markdown",
  "application/csv",
  "application/vnd.ms-excel",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/bmp",
  "image/tiff",
  "application/vnd.ms-outlook",
  "application/x-ms-msg",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.oasis.opendocument.presentation",
]);

export const getDocumentFileIncompatibilityReason = ({
  size,
  contentType,
}: {
  size: number;
  contentType: string;
}): IncompatibleFileReason | undefined => {
  if (size > MAX_FILE_SIZE) return INCOMPATIBLE_FILE_REASON.fileTooLarge;

  if (!SUPPORTED_CONTENT_TYPES.has(normalizeContentType(contentType)))
    return INCOMPATIBLE_FILE_REASON.unsupportedExtension;

  return undefined;
};
