import { request } from "@/lib/request";
import type { ListOrgUsersResponse } from "./route";

export { listOrgUsers };
export type { ListOrgUsersResponse, OrgUser };

type OrgUser = ListOrgUsersResponse["users"][number];

const listOrgUsers = (orgId: string, ids?: string[]) => {
  const params = new URLSearchParams();
  if (ids?.length) {
    params.set("ids", ids.join(","));
  }

  const query = params.toString();
  const path = `/api/orgs/${encodeURIComponent(orgId)}/users${query ? `?${query}` : ""}`;

  return request<ListOrgUsersResponse>(path);
};
