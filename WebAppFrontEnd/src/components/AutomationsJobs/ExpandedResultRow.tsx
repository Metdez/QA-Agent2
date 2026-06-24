import { getProjectAutomationJobRowResponse } from "@/app/api/orgs/[orgId]/projects/[projectId]/automations/api";
import { Markdown } from "@/components/Markdown";
import { TableCell, TableRow } from "@/components/ui/table";
import { Organization } from "@/db";
import { useSelectedFileNames } from "@/hooks/useSelectedFileNames";
import { useQuery } from "@tanstack/react-query";
import { LinkIcon } from "@heroicons/react/24/outline";
import { ChevronRightIcon, FileSearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  LegacySourceContext,
  LegacySourcesExplorer,
} from "./LegacySourcesExplorer";
import {
  AnalysisResult,
  AutomationJob,
  IndividualResponse,
  Source,
  SourceContext,
  TopicSynthesisResponse,
} from "./types";

export { ExpandedResultRow, ProjectRiskSynthesis, ResultDetails };

interface ExpandedResultRowProps {
  job: AutomationJob;
  organization: Organization;
  projectId: string;
  onViewSources: (contexts: SourceContext[]) => void;
}

function ExpandedResultRow(props: ExpandedResultRowProps): React.ReactNode {
  return (
    <TableRow>
      <TableCell colSpan={12} className="p-0">
        <ResultDetails {...props} />
      </TableCell>
    </TableRow>
  );
}

function ResultDetails({
  job,
  organization,
  projectId,
  onViewSources,
}: ExpandedResultRowProps): React.ReactNode {
  const t = useTranslations();
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>(
    {},
  );
  const selectedFileNames = useSelectedFileNames(
    organization.id,
    projectId,
    job.selectedFiles,
  );

  const getKey = (jobId: string, topic: string) => `${jobId}-${topic}`;

  const toggleTopic = (key: string) => {
    setExpandedTopics((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <div className="p-6 bg-white dark:bg-slate-800">
      {job.topicSyntheses && job.topicSyntheses.length > 0 ? (
        <div className="space-y-8">
          {job.topicSyntheses.map((topicSynthesis, topicIndex) => (
            <div
              key={topicIndex}
              className="border border-blue-100 dark:border-slate-700 rounded-lg overflow-hidden shadow-xs"
            >
              <div
                onClick={() =>
                  toggleTopic(getKey(job.id, topicSynthesis.topic))
                }
                className="bg-blue-50 dark:bg-slate-700 p-4 cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <ChevronRightIcon
                    className={`h-5 w-5 text-blue-600 dark:text-blue-400 transition-transform ${
                      expandedTopics[getKey(job.id, topicSynthesis.topic)]
                        ? "rotate-90"
                        : ""
                    }`}
                  />
                  <h4 className="font-semibold text-lg grow">
                    {topicSynthesis.topic}
                  </h4>
                </div>
              </div>
              <ProjectRiskSynthesis
                topicSynthesis={topicSynthesis}
                job={job}
                expandedTopics={expandedTopics}
                organization={organization.id}
                projectId={projectId}
                onViewSources={onViewSources}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {job.analysisResults?.map(
            (result: AnalysisResult, resultIndex: number) => (
              <div
                key={resultIndex}
                className="border border-blue-100 dark:border-slate-700 rounded-lg overflow-hidden shadow-xs"
              >
                <div className="bg-blue-50 dark:bg-slate-700 p-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <h4 className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                        {t("riskTopic")}
                      </h4>
                      <p className="font-medium">{result.riskTopic}</p>
                    </div>
                    <div>
                      <h4 className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                        {t("analysisQuestion")}
                      </h4>
                      <p className="font-medium">{result.analysisQuestions}</p>
                    </div>
                    <div>
                      <h4 className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                        {t("companyPosition")}
                      </h4>
                      <p className="font-medium">{result.companyPosition}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 p-5 bg-white dark:bg-slate-800 md:grid-cols-2">
                  <div>
                    <h4 className="text-sm uppercase tracking-wide text-blue-600 dark:text-blue-400 mb-3">
                      {t("mainAnalysis")}
                    </h4>
                    <div className="prose prose-slate dark:prose-invert max-w-none">
                      {result.mainAnalysis ? (
                        <Markdown>{result.mainAnalysis}</Markdown>
                      ) : (
                        t("automationResults.noMainAnalysisGenerated")
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm uppercase tracking-wide text-blue-600 dark:text-blue-400 mb-3">
                      {t("companyAnalysis")}
                    </h4>
                    <div className="prose prose-slate dark:prose-invert max-w-none">
                      {result.companyAnalysis ? (
                        <Markdown>{result.companyAnalysis}</Markdown>
                      ) : (
                        t("automationResults.noCompanyAnalysisGenerated")
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-blue-50 dark:border-slate-700">
                  <details>
                    <summary className="cursor-pointer text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 transition-colors">
                      {t("sourcesUsed")}{" "}
                      {result.usedSources
                        ? `(${result.usedSources.length})`
                        : ""}
                    </summary>
                    <div className="mt-3 pl-4 border-l-2 border-blue-100 dark:border-slate-700">
                      {result.usedSources && result.usedSources.length > 0 ? (
                        <ul className="space-y-3">
                          {result.usedSources.map(
                            (source: Source, sourceIndex: number) => (
                              <li key={sourceIndex} className="text-sm">
                                <div className="flex items-start">
                                  <span className="font-medium text-slate-700 dark:text-slate-300 mr-1">
                                    {t("source")} {sourceIndex + 1}:
                                  </span>
                                  <div>
                                    <div className="text-slate-600 dark:text-slate-400">
                                      {source.source}
                                    </div>
                                    {source.section && (
                                      <div className="text-slate-500 dark:text-slate-500 text-xs mt-1">
                                        {t("section")}: {source.section}
                                      </div>
                                    )}
                                    {source.pages &&
                                      source.pages.length > 0 && (
                                        <div className="text-slate-500 dark:text-slate-500 text-xs mt-1">
                                          {t("pages")}:{" "}
                                          {source.pages.join(", ")}
                                        </div>
                                      )}
                                  </div>
                                </div>
                              </li>
                            ),
                          )}
                        </ul>
                      ) : (
                        <p className="text-slate-500 dark:text-slate-400">
                          {t("automationResults.noSourceInformationAvailable")}
                        </p>
                      )}
                    </div>
                  </details>
                </div>
              </div>
            ),
          )}
        </div>
      )}

      <div className="mt-4">
        <details>
          <summary className="cursor-pointer text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 transition-colors">
            {t("automationResults.viewSelectedFiles")} (
            {job.selectedFiles.length})
          </summary>
          <div className="mt-3 pl-4 border-l-2 border-blue-100 dark:border-slate-700">
            <ul className="space-y-1">
              {selectedFileNames.map((fileName, index) => (
                <li
                  key={index}
                  className="text-sm text-slate-600 dark:text-slate-400"
                >
                  {fileName}
                </li>
              ))}
            </ul>
          </div>
        </details>
      </div>
    </div>
  );
}

interface ProjectRiskSynthesisProps {
  topicSynthesis: TopicSynthesisResponse;
  job: AutomationJob;
  expandedTopics: Record<string, boolean>;
  organization: string;
  projectId: string;
  onViewSources: (contexts: SourceContext[]) => void;
  onCopyLink?: () => void;
}

const ProjectRiskSynthesis: React.FC<ProjectRiskSynthesisProps> = ({
  topicSynthesis,
  job,
  expandedTopics,
  organization,
  projectId,
  onViewSources,
  onCopyLink,
}) => {
  const t = useTranslations();
  const isTopicExpanded = expandedTopics[`${job.id}-${topicSynthesis.topic}`];
  if (!isTopicExpanded) return null;

  return (
    <div className="bg-white dark:bg-slate-800">
      <div
        className={`grid gap-6 p-5 ${topicSynthesis.companySynthesis ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"}`}
      >
        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h4 className="text-sm uppercase tracking-wide text-blue-600 dark:text-blue-400 mb-3">
            {t("mainSynthesis")}
          </h4>
          <Markdown>{topicSynthesis.mainSynthesis}</Markdown>
        </div>
        {topicSynthesis.companySynthesis && (
          <div className="prose prose-slate dark:prose-invert max-w-none">
            <h4 className="text-sm uppercase tracking-wide text-blue-600 dark:text-blue-400 mb-3">
              {t("companySynthesis")}
            </h4>
            <Markdown>{topicSynthesis.companySynthesis}</Markdown>
          </div>
        )}
      </div>

      {(topicSynthesis.individualResponses
        ? topicSynthesis.individualResponses.length > 0
        : topicSynthesis.rowIndices.length > 0) && (
        <div className="px-5 pb-2 space-y-2">
          {topicSynthesis.individualResponses
            ? topicSynthesis.individualResponses.map((ir, i) => (
                <RowFromData
                  key={i}
                  individualResponse={ir}
                  onViewSources={onViewSources}
                />
              ))
            : topicSynthesis.rowIndices.map((rowIndex) => (
                <Row
                  key={rowIndex}
                  rowIndex={rowIndex}
                  job={job}
                  organization={organization}
                  projectId={projectId}
                  onViewSources={onViewSources}
                />
              ))}
        </div>
      )}

      <div className="flex items-center justify-end gap-1 px-5 py-3 border-t border-slate-100 dark:border-slate-700">
        {onCopyLink && (
          <button
            type="button"
            onClick={onCopyLink}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <LinkIcon className="h-4 w-4" />
            {t("share")}
          </button>
        )}
        {topicSynthesis.individualResponses ? (
          <button
            type="button"
            onClick={() => onViewSources(topicSynthesis.usedContexts)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <FileSearchIcon className="h-4 w-4" />
            {t("viewSources")} ({topicSynthesis.usedContexts.length})
          </button>
        ) : (
          <LegacySourcesExplorer
            contexts={
              topicSynthesis.usedContexts as unknown as LegacySourceContext[]
            }
          />
        )}
      </div>
    </div>
  );
};

interface RowFromDataProps {
  individualResponse: IndividualResponse;
  onViewSources: (contexts: SourceContext[]) => void;
}

const RowFromData: React.FC<RowFromDataProps> = ({
  individualResponse,
  onViewSources,
}) => {
  const t = useTranslations();
  return (
    <details className="border border-gray-200 dark:border-slate-700 rounded-lg overflow-hidden">
      <summary className="p-2 font-medium cursor-pointer">
        {individualResponse.query}
      </summary>
      <div className="space-y-4 p-2 pl-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <h6 className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              {t("mainAnalysis")}
            </h6>
            <div className="prose prose-sm prose-slate dark:prose-invert max-w-none">
              <Markdown>{individualResponse.mainAnalysis}</Markdown>
            </div>
          </div>
          <div>
            <h6 className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              {t("companyAnalysis")}
            </h6>
            <div className="prose prose-sm prose-slate dark:prose-invert max-w-none">
              <Markdown>{individualResponse.companyAnalysis}</Markdown>
            </div>
          </div>
        </div>
        {individualResponse.contexts.length > 0 && (
          <div className="flex justify-end">
            <button
              onClick={() => onViewSources(individualResponse.contexts)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <FileSearchIcon className="h-4 w-4" />
              {t("viewQuestionSources")} ({individualResponse.contexts.length})
            </button>
          </div>
        )}
      </div>
    </details>
  );
};

interface RowProps {
  rowIndex: string;
  job: AutomationJob;
  organization: string;
  projectId: string;
  onViewSources: (contexts: SourceContext[]) => void;
}

const Row: React.FC<RowProps> = ({
  rowIndex,
  job,
  organization,
  projectId,
  onViewSources,
}) => {
  const t = useTranslations();

  const { data: rowResponse } = useQuery({
    queryKey: [
      "rowResponse",
      job.id,
      job.automationId,
      rowIndex,
      organization,
      projectId,
    ],
    queryFn: () =>
      getProjectAutomationJobRowResponse(
        organization,
        projectId,
        job.automationId,
        job.id,
        rowIndex,
      ),
  });

  return (
    <details className="border border-gray-200 dark:border-slate-700 rounded-lg overflow-hidden">
      <summary className="p-2 font-medium cursor-pointer">
        {rowResponse ? rowResponse.query : t("loading")}
      </summary>

      {rowResponse && (
        <div className="space-y-4 p-2 pl-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h6 className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                {t("mainAnalysis")}
              </h6>
              <div className="prose prose-sm prose-slate dark:prose-invert max-w-none">
                <Markdown>{rowResponse.mainAnalysis}</Markdown>
              </div>
            </div>

            <div>
              <h6 className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                {t("companyAnalysis")}
              </h6>
              <div className="prose prose-sm prose-slate dark:prose-invert max-w-none">
                <Markdown>{rowResponse.companyAnalysis}</Markdown>
              </div>
            </div>
          </div>
          {rowResponse.contexts.length > 0 && (
            <div className="flex justify-end">
              <button
                onClick={() => onViewSources(rowResponse.contexts)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <FileSearchIcon className="h-4 w-4" />
                {t("viewQuestionSources")} ({rowResponse.contexts.length})
              </button>
            </div>
          )}
        </div>
      )}
    </details>
  );
};
