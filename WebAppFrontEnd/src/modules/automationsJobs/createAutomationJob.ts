import { automationJob, db } from "@/db";
import type { Project } from "@/db/schema";
import { batchClient, s3Client } from "@/lib/aws-clients";
import { config } from "@/lib/config";
import { getCorrelationId, serverLogger } from "@/lib/logs";
import { fetchAutomationRows } from "@/modules/automations/fetchAutomationRows";
import { getAutomationById } from "@/modules/automations/getAutomationById";
import { getAutomationJobManifestS3Key } from "@/modules/automations/orgAutomationS3";
import { SubmitJobCommand } from "@aws-sdk/client-batch";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { spawn } from "child_process";
import { eq } from "drizzle-orm";
import path from "path";
import { getAutomationJobFileVersionMappings } from "./getAutomationJobFileVersionMappings";
import { updateAutomationJobStatus } from "./updateAutomationJobStatus";

export { createAutomationJob };
export type { CreateAutomationJobInput };

async function submitJobToAwsBatch(
  automationJobId: string,
  orgId: string,
): Promise<string | undefined> {
  const response = await batchClient.send(
    new SubmitJobCommand({
      jobName: `automation-${automationJobId}`,
      jobQueue: config.AUTOMATION_JOB_QUEUE,
      jobDefinition: config.AUTOMATION_JOB_DEFINITION,
      parameters: {
        jobId: automationJobId,
        orgId,
        correlationId: getCorrelationId(),
      },
    }),
  );

  return response.jobId;
}

async function runAutomationLocally(
  automationJobId: string,
  orgId: string,
): Promise<void> {
  const cwd = path.join(process.cwd(), "..", "enlaye-ai", "enlaye-automations");
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      "uv",
      [
        "run",
        "python",
        "project-risk-analysis.py",
        "--job-id",
        automationJobId,
        "--org-id",
        orgId,
      ],
      {
        cwd,
        stdio: "inherit",
        env: {
          NODE_ENV: process.env.NODE_ENV,
          AWS_PROFILE: process.env.AWS_PROFILE,
          PATH: process.env.PATH,
          HOME: process.env.HOME,
        },
      },
    );

    child.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(`Automation ${automationJobId} exited with code ${code}`),
        );
      }
    });
    child.on("error", reject);
  })
    .then(async () => {
      await updateAutomationJobStatus({
        jobId: automationJobId,
        status: "completed",
      });
    })
    .catch(async (error: unknown) => {
      serverLogger.error({ err: error }, "Automation subprocess error");
      await updateAutomationJobStatus({
        jobId: automationJobId,
        status: "failed",
      });
    });
}

async function submitJob(
  automationJobId: string,
  orgId: string,
): Promise<string | undefined> {
  if (process.env.NODE_ENV === "development") {
    void runAutomationLocally(automationJobId, orgId);
    return undefined;
  }

  return submitJobToAwsBatch(automationJobId, orgId);
}

type CreateAutomationJobInput = {
  org: { id: string; name: string };
  automationId: string;
  project: Project;
  selectedFiles: string[];
  ranBy: { id: string };
  language: string;
};

const createAutomationJob = async (
  input: CreateAutomationJobInput,
): Promise<string> => {
  const { org, automationId, project, selectedFiles, ranBy, language } = input;
  const { id: orgId, name: orgName } = org;

  const automationRow = await getAutomationById({ orgId, automationId });
  const automationRows = await fetchAutomationRows({
    orgId,
    automationId,
    isAdvanced: automationRow.isAdvanced,
  });
  const automationData = {
    rows: automationRows,
    isAdvanced: automationRow.isAdvanced,
  };

  const nbDocuments = selectedFiles.length;
  const nbQueries = automationRows.length;

  const fileVersionMappings = await getAutomationJobFileVersionMappings({
    orgId,
    projectId: project.id,
    selectedFileVersionIds: selectedFiles,
  });

  const selectedFilesForScript = fileVersionMappings.map((r) => ({
    file_id: r.fileId,
    file_name: r.path,
  }));

  const [created] = await db
    .insert(automationJob)
    .values({
      orgId,
      projectId: project.id,
      automationId: automationRow.id,
      status: "queued",
      ranBy: ranBy.id,
      language,
      selectedFiles,
      nbQueries,
      nbDocuments,
    })
    .returning({ id: automationJob.id });

  const jobId = created.id;
  const manifestKey = getAutomationJobManifestS3Key(orgId, jobId);

  await s3Client.send(
    new PutObjectCommand({
      Bucket: config.AUTOMATIONS_BUCKET,
      Key: manifestKey,
      Body: JSON.stringify({
        language,
        automationData,
        selectedFiles: selectedFilesForScript,
        metrics: { orgName },
      }),
      ContentType: "application/json",
    }),
  );

  const awsBatchJobId = await submitJob(jobId, orgId);

  await db
    .update(automationJob)
    .set({
      status: "processing",
      updatedAt: new Date(),
      awsBatchJobId,
    })
    .where(eq(automationJob.id, jobId));

  return jobId;
};
