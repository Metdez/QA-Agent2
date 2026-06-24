export const calculateBufferChecksum = async (
  buffer: ArrayBuffer,
): Promise<string> => {
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
};

export const calculateFileChecksum = async (file: File): Promise<string> =>
  calculateBufferChecksum(await file.arrayBuffer());
