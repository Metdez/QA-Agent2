import type { AutomationJobStatus, AutomationType } from "@/db";

export type {
  AnalysisResult,
  Automation,
  AutomationJob,
  AutomationListItem,
  AutomationRow,
  AutomationRowResponse,
  FileVersionMapping,
  IndividualResponse,
  Source,
  SourceContext,
  SubchunkInfo,
  TopicSynthesisResponse,
};

interface AutomationRow {
  riskTopic: string;
  analysisQuestions: string;
  companyPosition: string;
}

interface AutomationListItem {
  id: string;
  title: string;
  type: AutomationType;
  createdAt: string;
  lastModified: string;
  createdBy: string;
}

interface Automation extends AutomationListItem {
  rows: AutomationRow[];
  isAdvanced?: boolean;
}

interface FileVersionMapping {
  fileId: string;
  versionId: string;
  documentId: string;
  path: string;
}

interface AutomationJob {
  id: string;
  automationId: string;
  title: string;
  type: AutomationType;
  projectName: string;
  status: AutomationJobStatus;
  createdAt: string;
  updatedAt: string;
  selectedFiles: string[];
  automationData?: Automation;
  results?: string | null;
  topicSyntheses?: TopicSynthesisResponse[];
  fileVersionMappings?: FileVersionMapping[];
  analysisResults?: AnalysisResult[];
  ranBy: string;
}

interface TopicSynthesisResponse {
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
}

interface IndividualResponse {
  query: string;
  mainAnalysis: string;
  companyAnalysis: string;
  companyPosition: string;
  contexts: SourceContext[];
}

// Matches Python RetrievedContext.model_dump()
interface SubchunkInfo {
  file_id: string;
  run_id: number;
  index: number;
  content: string;
  section_index: number;
  headings: string[];
  provenance: { page: number; bounding_box: number[] | null }[];
}

interface SourceContext {
  matched_subchunk: SubchunkInfo;
  section_subchunks: SubchunkInfo[];
  distance: number;
  relevance_score: number;
  file_name: string;
}

interface Source {
  database: string;
  source: string;
  section: string;
  pages: string[];
}

interface AnalysisResult {
  riskTopic?: string;
  analysisQuestions?: string;
  companyPosition?: string;
  mainAnalysis: string;
  companyAnalysis: string;
  usedSources: Source[];
}

interface AutomationRowResponse {
  query: string;
  mainAnalysis: string;
  companyAnalysis: string;
  companyPosition: string;
  contexts: SourceContext[];
  riskTopic?: string;
}
