import { db, user } from "@/db";
import { authorizeUser, getAllUsersFromOrg } from "@/lib/auth";
import { inArray } from "drizzle-orm";

export { listOrgUsers };
export type { ListOrgUsersResult, OrgUser };

type OrgUser = {
  id: string;
  name: string | null;
};

type ListOrgUsersResult = {
  users: OrgUser[];
};

const listOrgUsers = async ({
  orgId,
  ids,
}: {
  orgId: string;
  ids?: string[];
}): Promise<ListOrgUsersResult> => {
  await authorizeUser(orgId);

  const orgMemberIds = await getAllUsersFromOrg(orgId);
  const memberIdSet = new Set(orgMemberIds);

  const targetIds = ids?.filter((id) => memberIdSet.has(id)) ?? orgMemberIds;

  if (targetIds.length === 0) {
    return { users: [] };
  }

  const users = await db
    .select({
      id: user.id,
      name: user.name,
    })
    .from(user)
    .where(inArray(user.id, targetIds));

  return { users };
};
