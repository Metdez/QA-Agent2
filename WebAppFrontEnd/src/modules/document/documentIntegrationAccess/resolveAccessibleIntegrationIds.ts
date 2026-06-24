import { resolveAccessibleAutodeskIntegrationIds } from "@/modules/autodesk/viewerAccess/resolveAccessibleAutodeskIntegrationIds";
import { resolveAccessibleMicrosoftIntegrationIds } from "@/modules/microsoft/viewerAccess/resolveAccessibleMicrosoftIntegrationIds";

import type { DocumentIntegrationAccess } from "./types";

export const resolveAccessibleIntegrationIds = async ({
  projectId,
  userId,
}: {
  projectId: string;
  userId: string;
}): Promise<DocumentIntegrationAccess> => {
  const [microsoft, autodesk] = await Promise.all([
    resolveAccessibleMicrosoftIntegrationIds({ projectId, userId }),
    resolveAccessibleAutodeskIntegrationIds({ projectId, userId }),
  ]);

  return { microsoft, autodesk };
};
