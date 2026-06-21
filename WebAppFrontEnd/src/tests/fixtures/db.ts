/**
 * Database fixture helpers for node-environment integration tests.
 *
 * Each helper inserts a row and returns it. Tests are responsible for cleanup
 * in their own afterAll, which keeps FK ordering and connection lifecycle
 * explicit and predictable.
 *
 * Usage:
 *
 *   import { createTestUser, createTestOrg, createTestProject } from "@/tests/fixtures/db";
 *
 *   let userId: string;
 *   let orgId: string;
 *   let projectId: string;
 *
 *   beforeAll(async () => {
 *     ({ id: userId } = await createTestUser());
 *     ({ id: orgId } = await createTestOrg());
 *     ({ id: projectId } = await createTestProject(orgId));
 *   });
 *
 *   afterAll(async () => {
 *     await db.delete(project).where(eq(project.id, projectId));
 *     await db.delete(organization).where(eq(organization.id, orgId));
 *     await db.delete(user).where(eq(user.id, userId));
 *     await db.$client.end();
 *   });
 */

import { db, organization, project, user } from "@/db";
import type { Organization } from "@/db/schema";

export { createTestOrg, createTestProject, createTestUser };

async function createTestUser() {
  const [row] = await db
    .insert(user)
    .values({ clerkId: `test-clerk-user-${Date.now()}-${Math.random()}` })
    .returning();
  return row;
}

async function createTestOrg(overrides?: Partial<Organization>) {
  const [row] = await db
    .insert(organization)
    .values({
      clerkId: `test-clerk-org-${Date.now()}-${Math.random()}`,
      name: "Test Org",
      ...overrides,
    })
    .returning();
  return row;
}

async function createTestProject(
  orgId: string,
  overrides?: { name?: string; displayName?: string },
) {
  const [row] = await db
    .insert(project)
    .values({
      orgId,
      name: overrides?.name ?? "test-project",
      displayName: overrides?.displayName ?? "Test Project",
    })
    .returning();
  return row;
}
