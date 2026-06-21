import { request } from "@/lib/request";
import {
  buildAutomationFilterParams,
  type AutomationListFilters,
} from "@/modules/automations/automationListFilters";
import type {
  DeleteOrgAutomationResponse,
  GetOrgAutomationResponse,
  UpdateOrgAutomationBody,
  UpdateOrgAutomationResponse,
} from "./[automationId]/route";
import type {
  CreateOrgAutomationBody,
  CreateOrgAutomationResponse,
  ListOrgAutomationsResponse,
} from "./route";

export {
  createOrgAutomation,
  deleteOrgAutomation,
  getOrgAutomation,
  listOrgAutomations,
  updateOrgAutomation,
};
export type {
  AutomationListFilters,
  CreateOrgAutomationBody,
  CreateOrgAutomationResponse,
  DeleteOrgAutomationResponse,
  GetOrgAutomationResponse,
  ListOrgAutomationsResponse,
  UpdateOrgAutomationBody,
  UpdateOrgAutomationResponse,
};

const listOrgAutomations = (orgId: string, filters?: AutomationListFilters) => {
  const query = buildAutomationFilterParams(filters);
  return request<ListOrgAutomationsResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/automations${query ? `?${query}` : ""}`,
  );
};

const getOrgAutomation = (orgId: string, automationId: string) =>
  request<GetOrgAutomationResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/automations/${encodeURIComponent(automationId)}`,
  );

const createOrgAutomation = (orgId: string, body: CreateOrgAutomationBody) =>
  request<CreateOrgAutomationResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/automations`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );

const updateOrgAutomation = (
  orgId: string,
  automationId: string,
  body: UpdateOrgAutomationBody,
) =>
  request<UpdateOrgAutomationResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/automations/${encodeURIComponent(automationId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );

const deleteOrgAutomation = (orgId: string, automationId: string) =>
  request<DeleteOrgAutomationResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/automations/${encodeURIComponent(automationId)}`,
    { method: "DELETE" },
  );
