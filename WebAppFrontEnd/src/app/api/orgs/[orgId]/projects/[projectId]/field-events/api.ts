import type { GetFieldEventContextsResponse } from "@/app/api/orgs/[orgId]/projects/[projectId]/field-events/[eventId]/contexts/route";
import type {
  DeleteFieldEventResponse,
  SubmitFieldEventDraftPayload,
} from "@/app/api/orgs/[orgId]/projects/[projectId]/field-events/[eventId]/route";
import type {
  CreateFieldEventPayload,
  CreateFieldEventResponse,
} from "@/app/api/orgs/[orgId]/projects/[projectId]/field-events/route";
import { request } from "@/lib/request";

export {
  createFieldEvent,
  deleteFieldEvent,
  getFieldEventContexts,
  submitFieldEventDraft,
};
export type {
  CreateFieldEventPayload,
  CreateFieldEventResponse,
  DeleteFieldEventResponse,
  GetFieldEventContextsResponse,
  SubmitFieldEventDraftPayload,
};

const createFieldEvent = (
  orgId: string,
  projectId: string,
  fieldEvent: CreateFieldEventPayload,
) =>
  request<CreateFieldEventResponse>(
    `/api/orgs/${orgId}/projects/${projectId}/field-events`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fieldEvent),
    },
  );

const deleteFieldEvent = (orgId: string, projectId: string, eventId: string) =>
  request<DeleteFieldEventResponse>(
    `/api/orgs/${orgId}/projects/${projectId}/field-events/${eventId}`,
    { method: "DELETE" },
  );

const submitFieldEventDraft = (
  orgId: string,
  projectId: string,
  eventId: string,
  fieldEvent: SubmitFieldEventDraftPayload,
) =>
  request<{ success: boolean; eventId: string }>(
    `/api/orgs/${orgId}/projects/${projectId}/field-events/${eventId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fieldEvent),
    },
  );

const getFieldEventContexts = (
  orgId: string,
  projectId: string,
  eventId: string,
) =>
  request<GetFieldEventContextsResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/field-events/${encodeURIComponent(eventId)}/contexts`,
  );
