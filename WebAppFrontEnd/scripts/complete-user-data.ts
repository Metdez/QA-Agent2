import "dotenv/config";

import { db, user } from "@/db";
import { clerkClient } from "@clerk/nextjs/server";
import { eq, isNull, or } from "drizzle-orm";

const completeUserData = async () => {
  const usersNeedingUpdate = await db
    .select({
      clerkId: user.id,
    })
    .from(user)
    .where(or(isNull(user.name), isNull(user.email)));

  if (usersNeedingUpdate.length === 0) return;

  const clerkIds: string[] = usersNeedingUpdate.map((row) => row.clerkId);

  const clerk = await clerkClient();

  const { data: clerkUsers } = await clerk.users.getUserList({
    userId: clerkIds,
    limit: 500, // max is 501 https://clerk.com/docs/references/backend/user/get-user-list
  });

  await Promise.allSettled(
    clerkUsers.map((u) =>
      db
        .update(user)
        .set({
          email: u.emailAddresses[0].emailAddress,
          name: u.fullName,
        })
        .where(eq(user.id, u.id)),
    ),
  );
};

completeUserData();
