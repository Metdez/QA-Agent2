/**
 * Integration tests for createProject.
 *
 * Run against a real PostgreSQL database (configured via .env.test.local).
 *
 * authorizeUser is mocked via @/tests/mocks/auth — the mock still performs
 * the real org DB lookup so maxProjects is always read from the database.
 *
 * @jest-environment node
 */

import { db, organization, project, user } from "@/db";
import { createTestOrg, createTestUser } from "@/tests/fixtures/db";
import { setMockUserId } from "@/tests/mocks/auth";
import { eq } from "drizzle-orm";
import { createProject } from "./create-project";

jest.mock(
  "@/lib/auth",
  () => jest.requireActual("@/tests/mocks/auth").authMock,
);
jest.mock("@/modules/notifications/customerSuccess", () => ({
  notifyCSProjectCreated: jest.fn().mockResolvedValue(undefined),
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

let orgId: string;
let userId: string;

const projectData = {
  projectFullName: "Test Project",
  projectDisplayName: "Test Project",
  currency: "USD" as const,
};

async function setMaxProjects(maxProjects: number | null) {
  await db
    .update(organization)
    .set({ maxProjects })
    .where(eq(organization.id, orgId));
}

beforeAll(async () => {
  const u = await createTestUser();
  userId = u.id;
  setMockUserId(userId);

  const org = await createTestOrg();
  orgId = org.id;
});

afterEach(async () => {
  await db.delete(project).where(eq(project.orgId, orgId));
  await setMaxProjects(null);
});

afterAll(async () => {
  await db.delete(organization).where(eq(organization.id, orgId));
  await db.delete(user).where(eq(user.id, userId));
  await db.$client.end();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("createProject", () => {
  it("creates a project and returns its id", async () => {
    const { projectId } = await createProject(orgId, projectData);

    expect(projectId).toBeTruthy();
  });

  it("allows creating projects when maxProjects is null (unlimited)", async () => {
    await createProject(orgId, {
      ...projectData,
      projectFullName: "P1",
      projectDisplayName: "P1",
    });
    await createProject(orgId, {
      ...projectData,
      projectFullName: "P2",
      projectDisplayName: "P2",
    });

    const rows = await db
      .select()
      .from(project)
      .where(eq(project.orgId, orgId));
    expect(rows).toHaveLength(2);
  });

  it("allows creating the project that fills the quota exactly", async () => {
    await setMaxProjects(1);

    await expect(createProject(orgId, projectData)).resolves.toBeTruthy();
  });

  it("throws when the project limit is reached", async () => {
    await setMaxProjects(1);
    await createProject(orgId, projectData);

    await expect(
      createProject(orgId, {
        ...projectData,
        projectFullName: "P2",
        projectDisplayName: "P2",
      }),
    ).rejects.toThrow();
  });

  it("does not insert a project row when the limit is reached", async () => {
    await setMaxProjects(1);
    await createProject(orgId, projectData);

    await expect(
      createProject(orgId, {
        ...projectData,
        projectFullName: "P2",
        projectDisplayName: "P2",
      }),
    ).rejects.toThrow();

    const rows = await db
      .select()
      .from(project)
      .where(eq(project.orgId, orgId));
    expect(rows).toHaveLength(1);
  });
});
