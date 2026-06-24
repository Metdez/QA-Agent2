import { authorizeUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { getAutomationJobResultsS3Key } from "@/modules/automations/orgAutomationS3";
import { readAutomationJobS3Object } from "@/modules/automations/readAutomationJobS3Object";
import { getAutomationJobFileVersionMappingsForJob } from "./getAutomationJobFileVersionMappings";

export { getProjectAutomationJobResults };
export type { ProjectAutomationJobResults };

type Provenance = { page: number; bounding_box: number[] | null };

type SubchunkInfo = {
  file_id: string;
  run_id: number;
  index: number;
  content: string;
  section_index: number;
  headings: string[];
  provenance: Provenance[];
};

type SourceContext = {
  matched_subchunk: SubchunkInfo;
  section_subchunks: SubchunkInfo[];
  distance: number;
  relevance_score: number;
  file_name: string;
};

type IndividualResponse = {
  query: string;
  mainAnalysis: string;
  companyAnalysis: string;
  companyPosition: string;
  contexts: SourceContext[];
};

type TopicSynthesis = {
  topic: string;
  mainSynthesis: string;
  companySynthesis: string;
  queries: number[];
  companyPositions: string[];
  rowIndices: string[];
  individualResponses?: IndividualResponse[];
  usedContexts: SourceContext[];
  unusedFiles: string[];
  timestamp: string;
};

type FileVersionMapping = {
  fileId: string;
  versionId: string;
  documentId: string;
  path: string;
};

type ProjectAutomationJobResults = {
  topicSyntheses: TopicSynthesis[];
  fileVersionMappings: FileVersionMapping[];
};

const parseTopicSyntheses = (jsonString: string | null): TopicSynthesis[] => {
  if (!jsonString) return [];

  const parsed: unknown = JSON.parse(jsonString);
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("topicSyntheses" in parsed)
  ) {
    return [];
  }

  const syntheses = parsed.topicSyntheses;
  return Array.isArray(syntheses) ? syntheses : [];
};

const getProjectAutomationJobResults = async ({
  orgId,
  jobId,
}: {
  orgId: string;
  jobId: string;
}): Promise<ProjectAutomationJobResults> => {
  await authorizeUser(orgId);

  const [fileVersionMappings, resultsDataString] = await Promise.all([
    getAutomationJobFileVersionMappingsForJob({ orgId, jobId }),
    readAutomationJobS3Object({
      bucket: config.AUTOMATIONS_BUCKET,
      key: getAutomationJobResultsS3Key(orgId, jobId),
    }),
  ]);

  return {
    topicSyntheses: parseTopicSyntheses(resultsDataString),
    fileVersionMappings,
  };
};
