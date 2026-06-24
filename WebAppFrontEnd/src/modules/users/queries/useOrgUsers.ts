"use client";

import { listOrgUsers } from "@/app/api/orgs/[orgId]/users/api";
import { useQuery } from "@tanstack/react-query";

export { orgUsersQueryKey, useOrgUsers, useOrgUserDisplayName };

const orgUsersQueryKey = (orgId: string, userIds: string[]) =>
  ["orgUsers", orgId, [...userIds].sort().join(",")] as const;

const useOrgUsers = (orgId: string, userIds: string[]) => {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];

  return useQuery({
    queryKey: orgUsersQueryKey(orgId, uniqueIds),
    queryFn: () =>
      listOrgUsers(orgId, uniqueIds.length > 0 ? uniqueIds : undefined),
    enabled: Boolean(orgId),
  });
};

const useOrgUserDisplayName = (
  orgId: string,
  userIds: string[],
  userId: string | undefined,
) => {
  const { data, isLoading } = useOrgUsers(orgId, userIds);

  if (!userId) return { displayName: "-", isLoading: false };

  const displayName =
    data?.users.find((user) => user.id === userId)?.name ?? "-";

  return { displayName, isLoading };
};
