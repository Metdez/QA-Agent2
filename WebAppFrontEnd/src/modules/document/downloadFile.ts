export const getMimeTypeFromFilename = (filename: string): string => {
  const ext = filename.split(".").pop()?.toLowerCase();

  const map: Record<string, string> = {
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    dwg: "application/acad",
    dxf: "application/dxf",
    rvt: "application/octet-stream",
    ifc: "application/x-step",
    nwd: "application/octet-stream",
    zip: "application/zip",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    txt: "text/plain",
  };

  return map[ext ?? ""] ?? "application/octet-stream";
};

type DownloadFileFromUrlInput = {
  name: string;
  downloadUrl: string;
  mimeType?: string;
};

export const downloadFileFromUrl = async ({
  name,
  downloadUrl,
  mimeType,
}: DownloadFileFromUrlInput): Promise<File> => {
  const response = await fetch(downloadUrl);
  if (!response.ok) {
    throw new Error(`Failed to download ${name} (status ${response.status})`);
  }

  const contentType = response.headers.get("Content-Type");

  // Autodesk returns the mime type in the Content-Type header, but somehow it's not always correct.
  const finalMimeType =
    mimeType ??
    (!contentType || contentType === "application/octet-stream"
      ? getMimeTypeFromFilename(name)
      : contentType);

  const content = await response.arrayBuffer();
  return new File([content], name, {
    type: finalMimeType ?? "application/octet-stream",
  });
};
