export { isUploadingStale };

const UPLOADING_TIMEOUT_MS = 10 * 60 * 1000;

const isUploadingStale = (updatedAt: Date): boolean =>
  Date.now() - updatedAt.getTime() > UPLOADING_TIMEOUT_MS;
