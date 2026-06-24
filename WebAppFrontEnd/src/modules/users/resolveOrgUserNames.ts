import { listOrgUsers } from "@/app/api/orgs/[orgId]/users/api";

export { resolveOrgUserNames };

const resolveOrgUserNames = async (
  orgId: string,
  userIds: string[],
): Promise<Map<string, string>> => {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  if (uniqueIds.length === 0) return new Map();

  const { users } = await listOrgUsers(orgId, uniqueIds);

  return new Map(users.map((user) => [user.id, user.name ?? "N/A"]));
};
