import { GetObjectCommand } from "@aws-sdk/client-s3";
import { GetTranscriptionJobCommand } from "@aws-sdk/client-transcribe";
import { s3Client, transcribeClient } from "@/lib/aws-clients";
import { serverLogger } from "@/lib/logs";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { jobName } = await request.json();

    if (!jobName) {
      return NextResponse.json(
        { error: "Job name is required" },
        { status: 400 },
      );
    }

    // Check transcription job status
    const command = new GetTranscriptionJobCommand({
      TranscriptionJobName: jobName,
    });

    const response = await transcribeClient.send(command);
    const job = response.TranscriptionJob;

    if (!job) {
      return NextResponse.json(
        { error: "Transcription job not found" },
        { status: 404 },
      );
    }

    if (job.TranscriptionJobStatus === "FAILED") {
      return NextResponse.json({
        status: "FAILED",
        error: job.FailureReason || "Transcription failed",
      });
    }

    if (
      job.TranscriptionJobStatus === "COMPLETED" &&
      job.Transcript?.TranscriptFileUri
    ) {
      const bucketName =
        process.env.AWS_DYNAMIC_ASSETS_BUCKET || "transcribe-audio-temp";
      const key = `transcripts/${jobName}.json`;

      try {
        // Get the transcript file from S3
        const s3Response = await s3Client.send(
          new GetObjectCommand({
            Bucket: bucketName,
            Key: key,
          }),
        );

        if (s3Response.Body) {
          const transcriptData = await s3Response.Body.transformToString();
          const transcript = JSON.parse(transcriptData);

          // Extract the transcript text
          const transcriptText =
            transcript.results?.transcripts?.[0]?.transcript || "";

          return NextResponse.json({
            status: "COMPLETED",
            transcript: transcriptText,
          });
        }
      } catch (s3Error) {
        serverLogger.error(
          { err: s3Error },
          "Error reading transcript from S3",
        );
        return NextResponse.json({
          status: "COMPLETED",
          transcript: "Transcription completed but could not retrieve results.",
        });
      }
    }

    // Job is still in progress
    return NextResponse.json({
      status: job.TranscriptionJobStatus,
      message: "Transcription job is still in progress.",
    });
  } catch (error) {
    serverLogger.error({ err: error }, "Error getting transcription result");
    return NextResponse.json(
      { error: "Failed to get transcription result" },
      { status: 500 },
    );
  }
}
