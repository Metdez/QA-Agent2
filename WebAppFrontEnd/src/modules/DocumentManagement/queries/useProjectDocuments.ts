"use client";

import { listDocuments } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import type { AddedFileStatus } from "@/db";
import { sortDocumentTreeNodes } from "@/modules/document/sortDocumentTreeNodes";
import { useQuery } from "@tanstack/react-query";
import { SourceKind } from "@/modules/document/DocumentTree/types";

export { useProjectDocuments };

const POLLING_RATE = 10000;

const useProjectDocuments = (
  orgId: string,
  projectId: string,
  options?: {
    status?: AddedFileStatus;
    source?: SourceKind;
    enabled?: boolean;
    query?: string;
  },
) =>
  useQuery({
    queryKey: [
      "projectDocuments",
      orgId,
      projectId,
      options?.status,
      options?.query,
      options?.source,
    ],
    queryFn: () =>
      listDocuments(orgId, projectId, {
        status: options?.status,
        query: options?.query,
        source: options?.source,
      }),
    refetchInterval: (query) =>
      query.state.data?.hasProcessingFiles ? POLLING_RATE : false,
    select: (data) => sortDocumentTreeNodes(data.files),
    enabled: options?.enabled ?? true,
  });
