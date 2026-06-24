import { GetSignedUrlsResponse } from "@/app/api/file-upload/get-signed-urls/route";
import { request } from "@/lib/request";
import { ImageFile } from "../types";

export const uploadImagesToS3 = async (
  images: ImageFile[],
): Promise<ImageFile[]> => {
  const imagesToUpload = images
    .map((img, index) => [img, index] as const)
    .filter(([img]) => img.s3Url === undefined);

  if (imagesToUpload.length === 0) return images;

  const { signedUrls } = await request<GetSignedUrlsResponse>(
    "/api/file-upload/get-signed-urls",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fileNames: imagesToUpload.map(([img]) => img.file.name),
      }),
    },
  );

  if (signedUrls.length !== imagesToUpload.length) {
    console.error("Signed URL count mismatch", {
      requested: imagesToUpload.length,
      received: signedUrls.length,
    });
    throw new Error("Internal error: URLs do not match requested files");
  }
  await Promise.all(
    imagesToUpload.map(async ([imageFile, imageIndex], toUploadIndex) => {
      const signedUrl = signedUrls[toUploadIndex];

      const uploadResponse = await fetch(signedUrl.signedUrl, {
        method: "PUT",
        body: imageFile.file,
        headers: {
          "Content-Type": imageFile.file.type || "image/jpeg",
        },
      });
      if (!uploadResponse.ok) throw new Error("Failed to upload image to S3");

      images[imageIndex] = { ...images[imageIndex], s3Url: signedUrl.fileName };
    }),
  );

  return [...images];
};
