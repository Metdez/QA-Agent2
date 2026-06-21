import { PutObjectCommand } from "@aws-sdk/client-s3";
import {
  LanguageCode,
  StartTranscriptionJobCommand,
} from "@aws-sdk/client-transcribe";
import { s3Client, transcribeClient } from "@/lib/aws-clients";
import { serverLogger } from "@/lib/logs";
import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const audioFile = formData.get("audio") as File;
    const languageCode = (formData.get("languageCode") as string) || "en-US";

    if (!audioFile) {
      return NextResponse.json(
        { error: "No audio file provided" },
        { status: 400 },
      );
    }

    // Convert audio to buffer
    const audioBuffer = Buffer.from(await audioFile.arrayBuffer());

    // Upload to S3
    const bucketName =
      process.env.AWS_DYNAMIC_ASSETS_BUCKET || "transcribe-audio-temp";
    const key = `recordings/${uuidv4()}.webm`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: audioBuffer,
        ContentType: "audio/webm",
      }),
    );

    // Start transcription job
    const jobName = `transcription-${uuidv4()}`;
    const command = new StartTranscriptionJobCommand({
      TranscriptionJobName: jobName,
      LanguageCode: languageCode as LanguageCode,
      MediaFormat: "webm",
      Media: {
        MediaFileUri: `s3://${bucketName}/${key}`,
      },
      OutputBucketName: bucketName,
      OutputKey: `transcripts/${jobName}.json`,
    });

    await transcribeClient.send(command);

    return NextResponse.json({
      success: true,
      jobName,
      message: "Transcription job started. Results will be available shortly.",
    });
  } catch (error) {
    serverLogger.error({ err: error }, "Error transcribing audio");
    return NextResponse.json(
      { error: "Failed to transcribe audio" },
      { status: 500 },
    );
  }
}
