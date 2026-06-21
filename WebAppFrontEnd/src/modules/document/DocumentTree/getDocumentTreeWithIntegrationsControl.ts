import { resolveAccessibleIntegrationIds } from "@/modules/document/documentIntegrationAccess/resolveAccessibleIntegrationIds";

import type { FilterOptions } from "./applyFilters";
import type {
  DocumentTreeOutput,
  DocumentTreeScopeOptions,
} from "./getDocumentTree";
import { getDocumentTree } from "./getDocumentTree";

export type DocumentTreeWithIntegrationsControlScopeOptions = Omit<
  DocumentTreeScopeOptions,
  "accessibleIntegrations"
> & {
  userId: string;
};

export const getDocumentTreeWithIntegrationsControl = async ({
  scopeOptions,
  filterOptions,
}: {
  scopeOptions: DocumentTreeWithIntegrationsControlScopeOptions;
  filterOptions: FilterOptions;
}): Promise<DocumentTreeOutput> => {
  const { orgId, projectId, userId } = scopeOptions;

  const accessibleIntegrations = await resolveAccessibleIntegrationIds({
    projectId,
    userId,
  });

  return getDocumentTree({
    scopeOptions: { orgId, projectId, accessibleIntegrations },
    filterOptions,
  });
};
