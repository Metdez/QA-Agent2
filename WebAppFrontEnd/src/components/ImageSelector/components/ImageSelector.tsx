"use client";

import {
  FullScreenOverlay,
  usePreventScroll,
} from "@/app/FieldApps/[org]/[project]/layout";
import { Camera } from "lucide-react";
import Image from "next/image";
import { useCallback, useState } from "react";
import type { ImageFile, ImageSelectorProps } from "../types";

export const ImageSelector = ({
  images,
  onImagesAdd,
  onImageRemove,
  error,
  onErrorDismiss,
}: ImageSelectorProps) => {
  const [selectedImage, setSelectedImage] = useState<ImageFile | null>(null);

  // Handle file selection
  const handleFileSelection = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const fileArray = Array.from(files);
      onImagesAdd(fileArray);
    },
    [onImagesAdd],
  );

  // Handle camera selection
  const handleCameraSelection = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.capture = "camera";
    input.multiple = true;

    input.onchange = (event) => {
      const files = (event.target as HTMLInputElement).files;
      handleFileSelection(files);
    };

    input.click();
  }, [handleFileSelection]);

  const handleCloseModal = () => setSelectedImage(null);

  return (
    <div className="space-y-4">
      {/* Image Grid */}
      <div className="flex flex-wrap gap-3">
        {images.map((imageFile, index) => (
          <div
            key={`${imageFile.file.name}-${imageFile.file.lastModified}`}
            className="relative w-[70px] h-[70px] sm:w-[88px] sm:h-[88px] rounded-[10px] border border-slate-400 overflow-hidden cursor-pointer hover:scale-105 hover:shadow-lg transition-all duration-200"
            onClick={() => setSelectedImage(imageFile)}
          >
            <Image
              src={imageFile.localObjectURL}
              alt={`Image ${index + 1}`}
              width={88}
              height={88}
              className="w-full h-full object-cover"
              unoptimized
            />
          </div>
        ))}

        <button
          onClick={handleCameraSelection}
          className="w-[70px] h-[70px] sm:w-[88px] sm:h-[88px] bg-slate-200 rounded-[10px] border border-slate-400 flex items-center justify-center cursor-pointer hover:bg-slate-300 transition-colors"
        >
          <Camera className="h-5 w-5 sm:h-6 sm:w-6 text-slate-600" />
        </button>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-[10px] p-3 sm:p-4">
          <div className="flex justify-between items-start">
            <div className="flex-1 min-w-0">
              <p className="text-red-600 text-[14px] sm:text-[16px] leading-[16px] sm:leading-[20px] font-medium break-words">
                {error}
              </p>
            </div>
            <button
              onClick={onErrorDismiss}
              className="text-red-400 hover:text-red-600 text-lg font-bold ml-2 flex-shrink-0"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Image Modal */}
      {selectedImage && (
        <ImageModal
          image={selectedImage.file}
          imageUrl={selectedImage.localObjectURL}
          onClose={handleCloseModal}
          onRemove={() => {
            onImageRemove(selectedImage);
            handleCloseModal();
          }}
        />
      )}
    </div>
  );
};

const ImageModal = ({
  image,
  imageUrl,
  onClose,
  onRemove,
}: {
  image: File;
  imageUrl: string;
  onClose: () => void;
  onRemove: () => void;
}) => {
  usePreventScroll(true);

  return (
    <FullScreenOverlay>
      <div className="bg-white rounded-[10px] w-full h-full sm:h-auto max-w-4xl max-h-[90vh] overflow-hidden shadow-xl">
        <div className="flex justify-between items-center p-3 sm:p-4 border-b border-slate-200">
          <h3 className="text-sm sm:text-lg font-semibold text-black truncate flex-1 mr-2">
            {image.name}
          </h3>
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <button
              onClick={onRemove}
              className="text-red-600 hover:text-red-700 text-sm sm:text-base font-medium px-2 sm:px-3 py-1 rounded hover:bg-red-50 transition-colors"
            >
              Remove
            </button>
            <button
              onClick={onClose}
              className="text-slate-500 hover:text-slate-700 text-lg sm:text-2xl p-1"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="p-2 sm:p-4 flex-1 overflow-auto">
          <div className="relative">
            <Image
              src={imageUrl}
              alt="Enlarged photo"
              width={800}
              height={600}
              className="w-full h-auto max-h-[60vh] sm:max-h-[70vh] object-contain rounded-lg"
              unoptimized
            />
          </div>
        </div>
      </div>
    </FullScreenOverlay>
  );
};
