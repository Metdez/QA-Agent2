import { authenticateUser } from "@/lib/auth";
import { serverLogger } from "@/lib/logs";
import { getAutodesk } from "@/modules/autodesk/api/fetchAutodesk";
import { getAutodeskToken } from "@/modules/autodesk/tokens/getAutodeskToken";
import type { IssueType, RootCauseCategory } from "./data";

type AutodeskListResponse<T> = { results: T[] };

export async function getAutodeskInputs(projectId: string | null) {
  if (!projectId) return undefined;

  const { userId } = await authenticateUser();
  const token = await getAutodeskToken(userId);
  if (!token) return undefined;

  try {
    const [issueTypesRes, rootCausesRes] = await Promise.all([
      getAutodesk<AutodeskListResponse<IssueType>>(
        `/construction/issues/v1/projects/${projectId}/issue-types?include=subtypes`,
        token,
      ),
      getAutodesk<AutodeskListResponse<RootCauseCategory>>(
        `/construction/issues/v1/projects/${projectId}/issue-root-cause-categories?limit=9999&include=rootcauses`,
        token,
      ),
    ]);

    return {
      issueTypes: issueTypesRes.results,
      rootCauseCategories: rootCausesRes.results,
    };
  } catch (error) {
    serverLogger.error({ err: error }, "Failed to fetch Autodesk inputs");
    return undefined;
  }
}
