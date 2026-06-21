/* eslint-disable @next/next/no-img-element */
"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useState } from "react";

interface PhotoViewerProps {
  urls: string[];
}

export const PhotoViewer = ({ urls: photoUrls }: PhotoViewerProps) => {
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(
    null,
  );

  return (
    <div className="flex flex-wrap gap-4">
      {photoUrls.map((url, index) => (
        <div
          key={index}
          className="w-40 h-30 rounded-lg cursor-pointer border hover:scale-104 hover:shadow-lg transition-all duration-300 bg-cover bg-center"
          style={{
            backgroundImage: `url(${url})`,
          }}
          onClick={() => setSelectedPhotoIndex(index)}
        />
      ))}

      <Dialog
        open={selectedPhotoIndex !== null}
        onOpenChange={(value) => !value && setSelectedPhotoIndex(null)}
      >
        <DialogContent>
          <DialogTitle />
          {selectedPhotoIndex !== null && (
            <img
              src={photoUrls[selectedPhotoIndex]}
              alt={`Photo ${selectedPhotoIndex + 1}`}
              className="object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
