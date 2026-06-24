import { isFolder, TreeNode } from "@/utils/file-tree";
import type { ConfirmUploadOutput } from "./[documentId]/version/[versionId]/confirm-upload/route";
import type { GetPreprocessedFileResponse } from "./[documentId]/version/[versionId]/preprocessed-file/route";
import type {
  DocumentItem as DocumentItemOg,
  GetDocumentTreeOutput,
  GetDocumentTreeQuery,
  InitUploadInput,
  InitUploadOutput,
} from "./route";

import { AddedFileStatus, IncompatibleFileReason } from "@/db";
import { request } from "@/lib/request";
import { SourceKind } from "@/modules/document/DocumentTree/types";
import { JSONed } from "@/utils/api-errors";
import { DeleteDocumentOutput } from "./[documentId]/route";

export type {
  ConfirmUploadOutput,
  DocumentItem,
  GetDocumentTreeOutput,
  GetDocumentTreeQuery,
  GetPreprocessedFileResponse,
  InitUploadInput,
  InitUploadOutput,
  StatusItem,
};

export {
  confirmVersionUpload,
  createDocumentVersion,
  deleteDocument,
  flattenStatusByPath,
  getDocumentFileRedirectUrl,
  getPreprocessedFileUrl,
  listDocuments,
};

type DocumentItem = JSONed<DocumentItemOg>;

const createDocumentVersion = (
  org: string,
  project: string,
  input: InitUploadInput,
) =>
  request<InitUploadOutput>(
    `/api/orgs/${encodeURIComponent(org)}/projects/${encodeURIComponent(project)}/documents`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );

const confirmVersionUpload = (
  org: string,
  project: string,
  documentId: string,
  versionId: string,
  incompatibilityReason?: IncompatibleFileReason,
) =>
  request<ConfirmUploadOutput>(
    `/api/orgs/${encodeURIComponent(org)}/projects/${encodeURIComponent(project)}/documents/${encodeURIComponent(documentId)}/version/${encodeURIComponent(versionId)}/confirm-upload`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incompatibilityReason }),
    },
  );

const deleteDocument = (
  org: string,
  project: string,
  documentId: string,
  body: { sourceKind: SourceKind },
) =>
  request<DeleteDocumentOutput>(
    `/api/orgs/${encodeURIComponent(org)}/projects/${encodeURIComponent(project)}/documents/${encodeURIComponent(documentId)}`,
    {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );

const listDocuments = (
  org: string,
  project: string,
  query: GetDocumentTreeQuery = {},
) =>
  request<GetDocumentTreeOutput>(
    withQuery(
      query,
      `/api/orgs/${encodeURIComponent(org)}/projects/${encodeURIComponent(project)}/documents`,
    ),
  );

const getDocumentFileRedirectUrl = (
  org: string,
  project: string,
  documentId: string,
  versionId: string,
): string => {
  return `/api/orgs/${encodeURIComponent(org)}/projects/${encodeURIComponent(project)}/documents/${encodeURIComponent(documentId)}/version/${encodeURIComponent(versionId)}/file`;
};

const getPreprocessedFileUrl = (
  org: string,
  project: string,
  documentId: string,
  versionId: string,
) =>
  request<GetPreprocessedFileResponse>(
    `/api/orgs/${encodeURIComponent(org)}/projects/${encodeURIComponent(project)}/documents/${encodeURIComponent(documentId)}/version/${encodeURIComponent(versionId)}/preprocessed-file`,
    {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    },
  );

type StatusItem = {
  path: string;
  status: AddedFileStatus;
};
const flattenStatusByPath = (
  nodes: TreeNode<DocumentItem>[] | undefined,
): Record<string, StatusItem> => {
  let statusByPath: Record<string, StatusItem> = {};

  if (!nodes) return statusByPath;

  for (const node of nodes) {
    if (isFolder(node)) {
      statusByPath = { ...statusByPath, ...flattenStatusByPath(node.children) };
    } else {
      statusByPath[node.item.path] = {
        path: node.item.path,
        status: node.item.status,
      };
    }
  }

  return statusByPath;
};

const withQuery = (input: Record<string, string>, url: string) => {
  const queryString = new URLSearchParams();
  Object.entries(input).forEach(([key, value]) => {
    if (value) queryString.set(key, value);
  });
  return queryString.size > 0 ? `${url}?${queryString.toString()}` : url;
};
