import Spinner from "@/components/spinning_progress_bar";
import { Card } from "@/components/ui/card";
import { s3Client } from "@/lib/aws-clients";
import { config } from "@/lib/config";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { FileText } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { FieldEventData } from "./FieldEvent";
import { PhotoViewer } from "./PhotoViewer";

interface DetailsProps {
  event: FieldEventData;
}

const Details = async ({ event }: DetailsProps) => {
  const hasTranscript = event.userVoiceTranscript;
  const hasNotes = event.userNotes;
  const hasPhotos = event.pictureUrls.length > 0;

  if (!hasTranscript && !hasNotes && !hasPhotos) {
    return null;
  }

  const tUpdate = await getTranslations("fieldEvents.update");
  const tNew = await getTranslations("fieldEvents.new");
  const tDetails = await getTranslations("fieldEvents.details");

  return (
    <Card className="flex flex-col gap-6 p-6">
      <div className="flex flex-row items-center gap-2.5">
        <FileText className="h-5 w-5" />
        <h2 className="text-lg leading-none font-semibold">
          {tUpdate("headerTitle")}
        </h2>
      </div>

      {/* Recording Transcript Section */}
      {hasTranscript && (
        <div className="flex flex-col gap-4">
          <h4 className="text-sm leading-none font-semibold">
            {tNew("recordingTranscript")}
          </h4>
          <div className="bg-accent rounded-[10px] p-4">
            <p className="text-sm leading-normal">
              {event.userVoiceTranscript}
            </p>
          </div>
        </div>
      )}

      {/* User Notes Section */}
      {hasNotes && (
        <div className="flex flex-col gap-4">
          <h4 className="text-sm leading-none font-semibold">
            {tDetails("userNotes")}
          </h4>
          <div className="bg-accent rounded-[10px] p-4">
            <p className="text-sm leading-normal">{event.userNotes}</p>
          </div>
        </div>
      )}

      {/* Photos Section */}
      {hasPhotos && (
        <div className="flex flex-col gap-4">
          <h4 className="text-sm leading-none font-semibold">
            {tDetails("photosCount", { count: event.pictureUrls.length })}
          </h4>
          <Suspense fallback={<Spinner className="justify-start px-2" />}>
            <DynamicAssetPhotoViewer picturePaths={event.pictureUrls} />
          </Suspense>
        </div>
      )}
    </Card>
  );
};

const DynamicAssetPhotoViewer = async ({
  picturePaths,
}: {
  picturePaths: string[];
}) => {
  const urls = await Promise.all(picturePaths.map(getDynamicAssetSignedUrl));
  return <PhotoViewer urls={urls} />;
};

const getDynamicAssetSignedUrl = async (Key: string): Promise<string> => {
  const command = new GetObjectCommand({
    Bucket: config.AWS_DYNAMIC_ASSETS_BUCKET,
    Key,
  });
  return getSignedUrl(s3Client, command, { expiresIn: 3600 });
};

export { Details };
