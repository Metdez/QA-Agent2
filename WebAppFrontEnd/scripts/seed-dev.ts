import "dotenv/config";

import { db, organization, project } from "@/db";

const ENLAYE_DEMO_ID = "e86631a7-474f-4ad2-9623-d6fa7a55b969";

const insertOrgsAndProjects = async () => {
  await db
    .insert(organization)
    .values({
      id: ENLAYE_DEMO_ID,
      clerkId: "org_30ZAY29dUafbWSpoQI6Jcg8QISR",
      isInternal: true,
      name: "Enlaye Demo",
    })
    .onConflictDoNothing();

  await db.insert(project).values([
    {
      orgId: ENLAYE_DEMO_ID,
      name: "Test",
      displayName: "Test",
    },
  ]);
};

insertOrgsAndProjects().catch((err) => {
  console.error(err);
  process.exit(1);
});
