export interface FileDownloadInfo {
  id: string;
  name: string;
  path: string;
  downloadUrl: string;
  mimeType: string;
  size: number;
}

export type ImportFileOptions = {
  destinationPath?: string;
};
