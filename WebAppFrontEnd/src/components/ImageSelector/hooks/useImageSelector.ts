import { useCallback, useEffect, useState } from "react";
import type { ImageFile } from "../types";
import { uploadImagesToS3 } from "../utils/uploadImagesToS3";

export { useImageSelector };
export type { UseImageSelectorReturn };

interface UseImageSelectorReturn {
  images: ImageFile[];
  error: string | null;
  addImages: (files: File[]) => void;
  removeImage: (imageFile: ImageFile) => void;
  getS3Urls: () => Promise<string[]>;
}

const maxFileSize = 10 * 1024 * 1024;
const acceptedFileTypes = ["image/*"];

const useImageSelector = (): UseImageSelectorReturn => {
  const [images, setImages] = useState<ImageFile[]>([]);
  const [error, setError] = useState<string | null>(null);

  // On unmount, cleanup object URLs
  useEffect(() => {
    return () => {
      images.forEach((image) => URL.revokeObjectURL(image.localObjectURL));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addImages = useCallback((files: File[]) => {
    const validationErrors: string[] = [];
    const validFiles: File[] = [];

    // Validate each file
    files.forEach((file) => {
      const error = validateFile(file);
      if (error) {
        validationErrors.push(error);
      } else {
        validFiles.push(file);
      }
    });

    // Show validation errors
    if (validationErrors.length > 0) {
      setError(validationErrors.join("\n"));
      return;
    }

    // Create ImageFile objects for valid files
    const newImageFiles: ImageFile[] = validFiles.map((file) => ({
      file,
      localObjectURL: URL.createObjectURL(file),
      uploadState: "pending" as const,
    }));

    setImages((prev) => [...prev, ...newImageFiles]);
    setError(null);
  }, []);

  const removeImage = useCallback((imageFile: ImageFile) => {
    setImages((prev) => prev.filter((img) => img !== imageFile));
    if (imageFile.localObjectURL) {
      URL.revokeObjectURL(imageFile.localObjectURL);
    }
    setError(null);
  }, []);

  const getS3Urls = useCallback(async () => {
    const newImages = await uploadImagesToS3(images);
    setImages(newImages);
    return newImages.map((img) => {
      if (!img.s3Url)
        throw new Error("Internal error: Not all images were uploaded");
      return img.s3Url;
    });
  }, [images]);

  return {
    images,
    error,
    addImages,
    removeImage,
    getS3Urls,
  };
};

const validateFile = (file: File): string | null => {
  // Check file size
  if (file.size > maxFileSize) {
    return `File ${file.name} is too large. Maximum size is ${Math.round(maxFileSize / 1024 / 1024)}MB.`;
  }

  // Check file type
  const isValidType = acceptedFileTypes.some((type) => {
    if (type === "image/*") {
      return file.type.startsWith("image/");
    }
    return file.type === type;
  });

  if (!isValidType) {
    return `File ${file.name} is not a supported image type.`;
  }

  return null;
};
