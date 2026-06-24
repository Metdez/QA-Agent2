import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";

GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export const normalizeContentType = (contentType: string) =>
  contentType.trim().split(";")[0].trim().toLowerCase();

export const isPdfPasswordProtected = async (
  bytes: Uint8Array,
): Promise<boolean> => {
  // pdfjs transfers the buffer to its worker, which detaches the original.
  // Slice to pass a copy so the caller's buffer remains intact.
  const loadingTask = getDocument({ data: bytes.slice(), verbosity: 0 });
  try {
    const pdf = await loadingTask.promise;
    await pdf.destroy();
    return false;
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "PasswordException")
      return true;
    throw error;
  }
};
