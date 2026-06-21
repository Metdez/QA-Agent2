"use client";

import { useOrgUserDisplayName } from "@/modules/users/queries/useOrgUsers";

export { UserDisplayName };

const UserDisplayName = ({
  orgId,
  userId,
  userIds,
}: {
  orgId: string;
  userId: string;
  userIds: string[];
}) => {
  const { displayName, isLoading } = useOrgUserDisplayName(
    orgId,
    userIds,
    userId,
  );

  if (isLoading) return <>…</>;

  return <>{displayName}</>;
};
