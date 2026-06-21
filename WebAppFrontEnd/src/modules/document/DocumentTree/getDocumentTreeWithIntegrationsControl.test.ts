/**
 * Integration tests for getDocumentTreeWithIntegrationsControl.
 *
 * These tests run against a real PostgreSQL database (configured via
 * .env.test.local). Only external provider calls (Microsoft Graph, Autodesk
 * ACC) and token fetchers are mocked — all DB operations use the real schema.
 *
 * The scenarios mirror the "How to test" guidance in the PR description:
 * a project with SharePoint + ACC documents, viewed by a user with both
 * sessions, only one, or neither.
 *
 * @jest-environment node
 */

import { db } from "@/db";
import {
  Document,
  DocumentVersion,
  File,
  autodeskIntegration,
  microsoftIntegration,
  organization,
  project,
  user,
} from "@/db/schema";
import {
  createTestOrg,
  createTestProject,
  createTestUser,
} from "@/tests/fixtures/db";
import { eq, inArray } from "drizzle-orm";

jest.mock("@/modules/microsoft/tokens/getMicrosoftToken");
jest.mock("@/modules/autodesk/tokens/getAutodeskToken");
jest.mock("@/modules/microsoft/graph/getSiteDrives");
jest.mock("@/modules/autodesk", () => ({ listProjects: jest.fn() }));

import { getMicrosoftToken } from "@/modules/microsoft/tokens/getMicrosoftToken";
import { getAutodeskToken } from "@/modules/autodesk/tokens/getAutodeskToken";
import { getSiteDrives } from "@/modules/microsoft/graph/getSiteDrives";
import { listProjects } from "@/modules/autodesk";
import { getDocumentTreeWithIntegrationsControl } from "./getDocumentTreeWithIntegrationsControl";

const mockGetMicrosoftToken = getMicrosoftToken as jest.MockedFunction<
  typeof getMicrosoftToken
>;
const mockGetAutodeskToken = getAutodeskToken as jest.MockedFunction<
  typeof getAutodeskToken
>;
const mockGetSiteDrives = getSiteDrives as jest.MockedFunction<
  typeof getSiteDrives
>;
const mockListProjects = listProjects as jest.MockedFunction<
  typeof listProjects
>;

// ── fixtures ──────────────────────────────────────────────────────────────────

let orgId: string;
let projectId: string;
let userId: string;
let msIntegrationId1: string;
let msIntegrationId2: string;
let adIntegrationId1: string;
let adIntegrationId2: string;

let plainDocId: string;
let msDocId1: string;
let msDocId2: string;
let adDocId1: string;
let adDocId2: string;

const CS = {
  plain: "c100000000000000000000000000000000000000000000000000000000000001",
  ms1: "c200000000000000000000000000000000000000000000000000000000000002",
  ms2: "c300000000000000000000000000000000000000000000000000000000000003",
  ad1: "c400000000000000000000000000000000000000000000000000000000000004",
  ad2: "c500000000000000000000000000000000000000000000000000000000000005",
};

// ── lifecycle ─────────────────────────────────────────────────────────────────

beforeAll(async () => {
  const org = await createTestOrg();
  orgId = org.id;

  const u = await createTestUser();
  userId = u.id;

  const proj = await createTestProject(orgId, {
    name: "test-tree-project",
    displayName: "Test Tree Project",
  });
  projectId = proj.id;

  // Two Microsoft integrations on different sites/drives
  const [ms1] = await db
    .insert(microsoftIntegration)
    .values({
      projectId,
      siteId: "site-aaa",
      driveId: "drive-111",
      siteName: "Site A",
      driveName: "Drive 1",
    })
    .returning();
  msIntegrationId1 = ms1.id;

  const [ms2] = await db
    .insert(microsoftIntegration)
    .values({
      projectId,
      siteId: "site-bbb",
      driveId: "drive-222",
      siteName: "Site B",
      driveName: "Drive 2",
    })
    .returning();
  msIntegrationId2 = ms2.id;

  // Two Autodesk integrations on different ACC projects
  const [ad1] = await db
    .insert(autodeskIntegration)
    .values({
      projectId,
      accProjectId: "acc-proj-1",
      accHubId: "hub-1",
      accProjectName: "ACC 1",
    })
    .returning();
  adIntegrationId1 = ad1.id;

  const [ad2] = await db
    .insert(autodeskIntegration)
    .values({
      projectId,
      accProjectId: "acc-proj-2",
      accHubId: "hub-1",
      accProjectName: "ACC 2",
    })
    .returning();
  adIntegrationId2 = ad2.id;

  plainDocId = await seedDoc({ checksum: CS.plain, path: "plain.pdf" });
  msDocId1 = await seedDoc({
    checksum: CS.ms1,
    path: "sharepoint-a.pdf",
    msIntId: msIntegrationId1,
  });
  msDocId2 = await seedDoc({
    checksum: CS.ms2,
    path: "sharepoint-b.pdf",
    msIntId: msIntegrationId2,
  });
  adDocId1 = await seedDoc({
    checksum: CS.ad1,
    path: "autodesk-1.pdf",
    adIntId: adIntegrationId1,
  });
  adDocId2 = await seedDoc({
    checksum: CS.ad2,
    path: "autodesk-2.pdf",
    adIntId: adIntegrationId2,
  });
});

afterAll(async () => {
  await db
    .delete(Document)
    .where(
      inArray(Document.id, [
        plainDocId,
        msDocId1,
        msDocId2,
        adDocId1,
        adDocId2,
      ]),
    );
  await db.delete(File).where(inArray(File.checksum, Object.values(CS)));
  await db.delete(project).where(eq(project.id, projectId));
  await db.delete(user).where(eq(user.id, userId));
  await db.delete(organization).where(eq(organization.id, orgId));
  await db.$client.end();
});

beforeEach(() => jest.resetAllMocks());

// ── helper ────────────────────────────────────────────────────────────────────

async function seedDoc({
  checksum,
  path,
  msIntId,
  adIntId,
}: {
  checksum: string;
  path: string;
  msIntId?: string;
  adIntId?: string;
}): Promise<string> {
  const [file] = await db
    .insert(File)
    .values({
      checksum,
      size: 100,
      contentType: "application/pdf",
      status: "COMPLETE",
    })
    .returning();

  const [doc] = await db
    .insert(Document)
    .values({
      orgId,
      projectId,
      createdBy: userId,
      updatedBy: userId,
      microsoftIntegrationId: msIntId ?? null,
      autodeskIntegrationId: adIntId ?? null,
    })
    .returning();

  const [ver] = await db
    .insert(DocumentVersion)
    .values({
      orgId,
      documentId: doc.id,
      path,
      fileId: file.id,
      uploadedBy: userId,
    })
    .returning();

  await db
    .update(Document)
    .set({ currentVersionId: ver.id })
    .where(eq(Document.id, doc.id));

  return doc.id;
}

function visiblePaths(
  tree: Awaited<ReturnType<typeof getDocumentTreeWithIntegrationsControl>>,
) {
  const collect = (nodes: typeof tree.files): string[] =>
    nodes.flatMap((n) => ("item" in n ? [n.item.path] : collect(n.children)));
  return collect(tree.files);
}

const call = () =>
  getDocumentTreeWithIntegrationsControl({
    scopeOptions: { orgId, projectId, userId },
    filterOptions: {},
  });

// ── tests ─────────────────────────────────────────────────────────────────────

describe("getDocumentTreeWithIntegrationsControl", () => {
  it("shows only the plain document when the user has no provider sessions", async () => {
    mockGetMicrosoftToken.mockResolvedValue(null);
    mockGetAutodeskToken.mockResolvedValue(null);

    const paths = visiblePaths(await call());

    expect(paths).toContain("plain.pdf");
    expect(paths).not.toContain("sharepoint-a.pdf");
    expect(paths).not.toContain("sharepoint-b.pdf");
    expect(paths).not.toContain("autodesk-1.pdf");
    expect(paths).not.toContain("autodesk-2.pdf");
  });

  it("shows plain + SharePoint documents when the user has only a Microsoft session", async () => {
    mockGetMicrosoftToken.mockResolvedValue("ms-token");
    mockGetAutodeskToken.mockResolvedValue(null);
    mockGetSiteDrives.mockImplementation((_token, siteId) =>
      Promise.resolve(
        siteId === "site-aaa"
          ? [{ id: "drive-111", name: "D1", driveType: "documentLibrary" }]
          : [{ id: "drive-222", name: "D2", driveType: "documentLibrary" }],
      ),
    );

    const paths = visiblePaths(await call());

    expect(paths).toContain("plain.pdf");
    expect(paths).toContain("sharepoint-a.pdf");
    expect(paths).toContain("sharepoint-b.pdf");
    expect(paths).not.toContain("autodesk-1.pdf");
    expect(paths).not.toContain("autodesk-2.pdf");
  });

  it("shows plain + Autodesk documents when the user has only an Autodesk session", async () => {
    mockGetMicrosoftToken.mockResolvedValue(null);
    mockGetAutodeskToken.mockResolvedValue("ad-token");
    mockListProjects.mockResolvedValue([
      { id: "acc-proj-1", name: "P1", hubId: "hub-1", accountId: "acct-1" },
      { id: "acc-proj-2", name: "P2", hubId: "hub-1", accountId: "acct-1" },
    ]);

    const paths = visiblePaths(await call());

    expect(paths).toContain("plain.pdf");
    expect(paths).not.toContain("sharepoint-a.pdf");
    expect(paths).not.toContain("sharepoint-b.pdf");
    expect(paths).toContain("autodesk-1.pdf");
    expect(paths).toContain("autodesk-2.pdf");
  });

  it("shows only the files the user has access to when access is partial", async () => {
    // Microsoft: site-aaa/drive-111 is accessible, site-bbb/drive-222 is not
    // Autodesk: acc-proj-1 is accessible, acc-proj-2 is not
    mockGetMicrosoftToken.mockResolvedValue("ms-token");
    mockGetAutodeskToken.mockResolvedValue("ad-token");
    mockGetSiteDrives.mockImplementation((_token, siteId) =>
      Promise.resolve(
        siteId === "site-aaa"
          ? [{ id: "drive-111", name: "D1", driveType: "documentLibrary" }]
          : [],
      ),
    );
    mockListProjects.mockResolvedValue([
      { id: "acc-proj-1", name: "P1", hubId: "hub-1", accountId: "acct-1" },
    ]);

    const paths = visiblePaths(await call());

    expect(paths).toContain("plain.pdf");
    expect(paths).toContain("sharepoint-a.pdf");
    expect(paths).not.toContain("sharepoint-b.pdf");
    expect(paths).toContain("autodesk-1.pdf");
    expect(paths).not.toContain("autodesk-2.pdf");
  });
});
