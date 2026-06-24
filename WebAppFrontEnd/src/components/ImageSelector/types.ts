export interface ImageSelectorProps {
  images: ImageFile[];
  onImagesAdd: (files: File[]) => void;
  onImageRemove: (imageFile: ImageFile) => void;
  error?: string | null;
  onErrorDismiss?: () => void;
}

export interface ImageFile {
  file: File;
  localObjectURL: string;
  s3Url?: string;
}

export interface UploadProgress {
  fileName: string;
  progress: number;
  status: "uploading" | "success" | "error";
  error?: string;
}

export interface FailedUpload {
  fileName: string;
  error: string;
  retryCount: number;
}
