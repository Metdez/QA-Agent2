import { db, organization, user as userTable } from "@/db";
import { getOrganizationById } from "@/db/queries";
import { serverLogger } from "@/lib/logs";
import { shouldWelcomeNewEnlaye } from "@/lib/app-release";
import { config } from "@/lib/config";
import { isDemoAlwaysPopupEmail } from "@/lib/demo-popup-users";
import { memoizeWithTtl } from "@/utils/memoize";
import { createClerkClient } from "@clerk/backend";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { eq, inArray } from "drizzle-orm";
import { unauthorized } from "next/navigation";
import { cache } from "react";

export {
  authenticateUser,
  authorizeUser,
  createUserIfNotExists,
  getAllUsersFromOrg,
  getUserOrgs,
};

const authorizeUser = async (orgId: string) => {
  const { user } = await authenticateUser();
  const org = await getOrganizationById(orgId);
  const memberships = await getClerkUserOrgs(user.clerkId);

  if (!org) return unauthorized();
  if (!memberships.some((m) => m.organization.id === org.clerkId))
    return unauthorized();

  return { userId: user.id, user, org };
};

const getClerkUserOrgs = memoizeWithTtl(
  async (clerkId: string) => {
    const clerk = await clerkClient();
    const memberships = await clerk.users.getOrganizationMembershipList({
      userId: clerkId,
      limit: 100,
    });
    return memberships.data;
  },
  {
    ttlMs: 60000 * 3, // 3 minutes
  },
);

// react.cache: one auth resolution per request (parallel RSC trees share the same result).
const authenticateUserImpl = async () => {
  const { userId: clerkUserId } = await auth();
  if (!clerkUserId) {
    throw new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
    });
  }

  const user = await createUserIfNotExists(clerkUserId);
  const welcomeNewRelease =
    isDemoAlwaysPopupEmail(user.email) ||
    shouldWelcomeNewEnlaye(user.lastActiveAt);

  if (user.acceptedEula) {
    await touchUserLastActiveAt(clerkUserId);
  }

  return { userId: user.id, user, welcomeNewRelease };
};

const authenticateUser = cache(authenticateUserImpl);

const touchUserLastActiveAt = async (clerkUserId: string) => {
  await db
    .update(userTable)
    .set({ lastActiveAt: new Date() })
    .where(eq(userTable.clerkId, clerkUserId));
};

async function createUserIfNotExists(
  clerkUserId: string,
): Promise<typeof userTable.$inferSelect> {
  const [existingUser] = await db
    .select()
    .from(userTable)
    .where(eq(userTable.clerkId, clerkUserId))
    .limit(1);

  if (existingUser) return existingUser;

  const clerk = await clerkClient();
  const clerkUser = await clerk.users.getUser(clerkUserId);

  const [newUser] = await db
    .insert(userTable)
    .values({
      clerkId: clerkUserId,
      email: clerkUser.emailAddresses[0]?.emailAddress,
      name: clerkUser.fullName,
    })
    .onConflictDoNothing()
    .returning();

  if (!newUser) {
    const [existingAfterRace] = await db
      .select()
      .from(userTable)
      .where(eq(userTable.clerkId, clerkUserId))
      .limit(1);
    if (!existingAfterRace)
      throw new Error(`Failed to get existing user ${clerkUserId}`);
    return existingAfterRace;
  }

  return newUser;
}

async function getAllUsersFromOrg(orgId: string): Promise<string[]> {
  const clerk = createClerkClient({
    secretKey: config.CLERK_SECRET_KEY,
  });

  const orgRow = await db.query.organization.findFirst({
    where: eq(organization.id, orgId),
    columns: { clerkId: true },
  });

  const clerkOrgId = orgRow?.clerkId;
  if (!clerkOrgId) {
    serverLogger.warn({ orgId }, "Organization has no Clerk clerkId");
    return [];
  }

  // take all users from that org in Clerk (max 500 per page)
  const clerkUserIds: string[] = [];
  let offset = 0;
  const limit = 500;

  while (true) {
    const { data, totalCount } =
      await clerk.organizations.getOrganizationMembershipList({
        organizationId: clerkOrgId,
        limit,
        offset,
      });

    if (!data?.length) break;

    for (const m of data) {
      const uid = m.publicUserData?.userId;
      if (uid) clerkUserIds.push(uid);
    }

    offset += data.length;
    if (offset >= (totalCount ?? offset)) break;
  }

  if (clerkUserIds.length === 0) return [];

  // Change Clerk IDs to internal user UUIDs
  const rows = await db
    .select({ id: userTable.id })
    .from(userTable)
    .where(inArray(userTable.clerkId, clerkUserIds));

  return rows.map((r) => r.id);
}

const getUserOrgs = async (clerkId: string) => {
  const clerkOrgs = await getClerkUserOrgs(clerkId);
  return db.query.organization.findMany({
    where: inArray(
      organization.clerkId,
      clerkOrgs.map((o) => o.organization.id),
    ),
  });
};
