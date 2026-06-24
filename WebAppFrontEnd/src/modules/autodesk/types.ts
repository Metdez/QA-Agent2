export type {
  AccHub,
  AccProject,
  AdminProject,
  AdminProjectsResponse,
  HubAttributes,
  JsonApiResource,
  PagedResponse,
};

type JsonApiResource<TAttr = unknown> = {
  id: string;
  type: string;
  attributes?: TAttr;
  relationships?: unknown;
};

type HubAttributes = {
  name?: string;
  region?: string;
};

type AccProject = {
  id: string;
  name: string;
  hubId: string;
  accountId: string;
  platform?: string;
};

type AdminProject = {
  id: string;
  name: string;
  platform: string;
};

type AdminProjectsResponse = {
  results: AdminProject[];
};

type PagedResponse<TAttr> = {
  data?: JsonApiResource<TAttr>[];
  links?: { next?: { href?: string } };
};

type AccHub = {
  id: string; // e.g. "b.1234567890", "a.abcdef" (personal)
  name: string;
  region: string;
  accountId?: string; // present when it's a "b." hub
  kind: "org" | "personal" | "unknown";
};

export type AutodeskIntegration = {
  id: string;
  accProjectId: string;
  accHubId: string;
  projectId: string;
};
