type FileUploadInfo = { name: string; mimeType?: string };

export const uploadFile = async (
  file: FileUploadInfo,
  content: ArrayBuffer,
  uploadUrl: string,
): Promise<void> => {
  const uploadResponse = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": file.mimeType || "application/octet-stream",
    },
    body: Buffer.from(content),
  });
  if (!uploadResponse.ok) {
    throw new Error(
      `Failed to upload ${file.name} to S3 (status ${uploadResponse.status})`,
    );
  }
};
