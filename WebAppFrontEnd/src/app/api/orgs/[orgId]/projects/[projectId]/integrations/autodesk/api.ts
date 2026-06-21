import { request } from "@/lib/request";
import {
  GetAutodeskIntegrationResponse,
  PutAutodeskIntegrationResponse,
} from "./route";

export {
  deleteAutodeskIntegration,
  getAutodeskIntegration,
  putAutodeskIntegration,
};

/**
 * Get the Autodesk integration for a project.
 * @param orgId - The organization ID.
 * @param projectId - The project ID.
 * @returns The Autodesk integration.
 */
const getAutodeskIntegration = async (orgId: string, projectId: string) =>
  await request<GetAutodeskIntegrationResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/integrations/autodesk`,
  );

/**
 * Delete the Autodesk integration for a project.
 * @param orgId - The organization ID.
 * @param projectId - The project ID.
 * @returns The success of the operation.
 */
const deleteAutodeskIntegration = async (orgId: string, projectId: string) =>
  await request<{ success: boolean }>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/integrations/autodesk`,
    {
      method: "DELETE",
    },
  );

/**
 * Replace the Autodesk integration for a project.
 * @param orgId - The organization ID.
 * @param projectId - The project ID.
 * @param accProjectId - The Autodesk project ID.
 * @param accHubId - The Autodesk hub ID.
 * @returns The updated Autodesk integration.
 */
const putAutodeskIntegration = async (
  orgId: string,
  projectId: string,
  accProjectId: string,
  accHubId: string,
  accProjectName?: string,
) =>
  await request<PutAutodeskIntegrationResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/integrations/autodesk`,
    {
      method: "PUT",
      body: JSON.stringify({
        accProjectId,
        accHubId,
        accProjectName,
      }),
    },
  );
