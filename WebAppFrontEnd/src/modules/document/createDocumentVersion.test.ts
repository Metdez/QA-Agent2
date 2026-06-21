/**
 * Integration tests for createDocumentVersion.
 *
 * These tests run against a real PostgreSQL database (configured via
 * .env.test.local). Only generateUploadUrl is mocked — all DB operations
 * use the real schema.
 *
 * @jest-environment node
 */

import { db } from "@/db";
import {
  Document,
  DocumentVersion,
  File,
  organization,
  project,
  user,
} from "@/db/schema";
import { authorizeUser } from "@/lib/auth";
import {
  createTestOrg,
  createTestProject,
  createTestUser,
} from "@/tests/fixtures/db";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { createDocumentVersion } from "./createDocumentVersion";

jest.mock("@/lib/auth");

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const MOCK_UPLOAD_URL = "https://s3.example/upload";

let orgId: string;
let projectId: string;
let userId: string;

const mockAuthorizeUser = authorizeUser as jest.MockedFunction<
  typeof authorizeUser
>;
const generateUploadUrl = jest.fn().mockResolvedValue(MOCK_UPLOAD_URL);

// Checksums used across tests — must be unique enough to avoid collisions
const CS = {
  A: "aaaa000000000000000000000000000000000000000000000000000000000000",
  B: "bbbb000000000000000000000000000000000000000000000000000000000000",
  C: "cccc000000000000000000000000000000000000000000000000000000000000",
  D: "dddd000000000000000000000000000000000000000000000000000000000000",
  E: "eeee000000000000000000000000000000000000000000000000000000000000",
  F: "ffff000000000000000000000000000000000000000000000000000000000000",
} as const;

const ALL_CHECKSUMS = Object.values(CS);

beforeAll(async () => {
  const org = await createTestOrg();
  orgId = org.id;

  const u = await createTestUser();
  userId = u.id;

  const proj = await createTestProject(orgId);
  projectId = proj.id;
});

beforeEach(() => {
  mockAuthorizeUser.mockResolvedValue(
    // We only need userId in createDocumentVersion; cast the rest to any.
    { userId } as Awaited<ReturnType<typeof authorizeUser>>,
  );
  generateUploadUrl.mockClear();
});

afterEach(async () => {
  // Cascade-delete documents (→ document_version) then loose files.
  await db.delete(Document).where(eq(Document.projectId, projectId));
  await db.delete(File).where(inArray(File.checksum, ALL_CHECKSUMS));
});

afterAll(async () => {
  await db.delete(project).where(eq(project.id, projectId));
  await db.delete(user).where(eq(user.id, userId));
  await db.delete(organization).where(eq(organization.id, orgId));
  await db.$client.end();
});

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

const call = (path: string, checksum: string, overrides?: { size?: number }) =>
  createDocumentVersion(
    {
      orgId,
      projectId,
      path,
      checksum,
      size: overrides?.size ?? 1024,
      contentType: "application/pdf",
    },
    { generateUploadUrl },
  );

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("createDocumentVersion", () => {
  describe("same path, same checksum (file already COMPLETE)", () => {
    it("returns the existing version and does not call generateUploadUrl", async () => {
      // First upload: creates file, document, and version
      const first = await call("docs/report.pdf", CS.A);
      expect(first.uploadUrl).toBe(MOCK_UPLOAD_URL);

      // Simulate successful upload: mark file as COMPLETE
      await db
        .update(File)
        .set({ status: "COMPLETE", updatedAt: new Date() })
        .where(eq(File.checksum, CS.A));

      generateUploadUrl.mockClear();

      // Second upload: should short-circuit and return the same version
      const second = await call("docs/report.pdf", CS.A);

      expect(second.documentVersionId).toBe(first.documentVersionId);
      expect(second.documentId).toBe(first.documentId);
      expect(second.uploadUrl).toBeUndefined();
      expect(generateUploadUrl).not.toHaveBeenCalled();
    });
  });

  describe("same path, different checksum", () => {
    it("creates a new version on the same document and provides an upload URL", async () => {
      // First upload
      const first = await call("docs/report.pdf", CS.A);
      await db
        .update(File)
        .set({ status: "COMPLETE", updatedAt: new Date() })
        .where(eq(File.checksum, CS.A));

      generateUploadUrl.mockClear();

      // Second upload with a different file content
      const second = await call("docs/report.pdf", CS.B);

      expect(second.documentId).toBe(first.documentId);
      expect(second.documentVersionId).not.toBe(first.documentVersionId);
      expect(second.uploadUrl).toBe(MOCK_UPLOAD_URL);
      expect(generateUploadUrl).toHaveBeenCalledTimes(1);
    });
  });

  describe("new path, file does not exist", () => {
    it("creates document, file, and version; provides an upload URL", async () => {
      const result = await call("docs/new-file.pdf", CS.C);

      expect(result.documentId).toBeTruthy();
      expect(result.documentVersionId).toBeTruthy();
      expect(result.uploadUrl).toBe(MOCK_UPLOAD_URL);
      expect(generateUploadUrl).toHaveBeenCalledTimes(1);

      // Verify DB state
      const version = await db.query.DocumentVersion.findFirst({
        where: eq(DocumentVersion.id, result.documentVersionId),
      });
      expect(version).toBeDefined();
      expect(version!.path).toBe("docs/new-file.pdf");

      const file = await db.query.File.findFirst({
        where: eq(File.checksum, CS.C),
      });
      expect(file).toBeDefined();
      expect(file!.status).toBe("UPLOADING");
    });
  });

  describe("new path, file exists and is UPLOADING (not stuck)", () => {
    it("creates a new version pointing to the existing file without a new upload URL", async () => {
      // The file is already being uploaded — no need for a second upload URL.
      const [existingFile] = await db
        .insert(File)
        .values({
          checksum: CS.D,
          size: 2048,
          contentType: "application/pdf",
          status: "UPLOADING",
        })
        .returning();

      const result = await call("docs/other-path.pdf", CS.D);

      expect(result.documentId).toBeTruthy();
      expect(result.documentVersionId).toBeTruthy();
      expect(result.uploadUrl).toBeUndefined();
      expect(generateUploadUrl).not.toHaveBeenCalled();

      const version = await db.query.DocumentVersion.findFirst({
        where: eq(DocumentVersion.id, result.documentVersionId),
      });
      expect(version!.fileId).toBe(existingFile.id);
    });
  });

  describe("new path, file exists and is UPLOADING (stuck)", () => {
    it("creates a new version and provides an upload URL", async () => {
      const stuckAt = new Date(Date.now() - 11 * 60 * 1000);
      const [existingFile] = await db
        .insert(File)
        .values({
          checksum: CS.E,
          size: 2048,
          contentType: "application/pdf",
          status: "UPLOADING",
          updatedAt: stuckAt,
        })
        .returning();

      const result = await call("docs/stuck-new-path.pdf", CS.E);

      expect(result.documentId).toBeTruthy();
      expect(result.documentVersionId).toBeTruthy();
      expect(result.uploadUrl).toBe(MOCK_UPLOAD_URL);

      const version = await db.query.DocumentVersion.findFirst({
        where: eq(DocumentVersion.id, result.documentVersionId),
      });
      expect(version!.fileId).toBe(existingFile.id);
    });
  });

  describe("same path, same checksum (file stuck)", () => {
    it("returns the existing version with a fresh upload URL", async () => {
      const first = await call("docs/stuck-same-path.pdf", CS.E);
      expect(first.uploadUrl).toBe(MOCK_UPLOAD_URL);

      // Simulate the upload getting stuck
      await db
        .update(File)
        .set({ updatedAt: new Date(Date.now() - 11 * 60 * 1000) })
        .where(eq(File.checksum, CS.E));

      generateUploadUrl.mockClear();

      const second = await call("docs/stuck-same-path.pdf", CS.E);

      expect(second.documentVersionId).toBe(first.documentVersionId);
      expect(second.documentId).toBe(first.documentId);
      expect(second.uploadUrl).toBe(MOCK_UPLOAD_URL);
      expect(generateUploadUrl).toHaveBeenCalledTimes(1);
    });
  });

  describe("new path, file exists with terminal status (COMPLETE, ERROR, INCOMPATIBLE)", () => {
    it.each(["COMPLETE", "ERROR", "INCOMPATIBLE"] as const)(
      "status %s: creates a new version without calling generateUploadUrl",
      async (status) => {
        // Use a unique path per status so afterEach cleanup works cleanly
        const checksum = CS.C; // reuse CS.C — afterEach deletes it

        const [existingFile] = await db
          .insert(File)
          .values({
            checksum,
            size: 4096,
            contentType: "application/pdf",
            status,
          })
          .returning();

        const result = await call(`docs/terminal-${status}.pdf`, checksum);

        expect(result.documentId).toBeTruthy();
        expect(result.documentVersionId).toBeTruthy();
        expect(result.uploadUrl).toBeUndefined();
        expect(generateUploadUrl).not.toHaveBeenCalled();

        const version = await db.query.DocumentVersion.findFirst({
          where: eq(DocumentVersion.id, result.documentVersionId),
        });
        expect(version!.fileId).toBe(existingFile.id);
      },
    );
  });

  describe("idempotency: calling again while file is still UPLOADING", () => {
    it("returns the same version with no upload URL (file upload is already in progress)", async () => {
      const first = await call("docs/idempotent.pdf", CS.A);
      expect(first.uploadUrl).toBe(MOCK_UPLOAD_URL);

      // File is still UPLOADING (not stuck) — calling again should return the
      // same version without a new upload URL, signalling the upload is already
      // in progress and the caller should not start a second upload.
      const second = await call("docs/idempotent.pdf", CS.A);

      expect(second.documentVersionId).toBe(first.documentVersionId);
      expect(second.documentId).toBe(first.documentId);
      expect(second.uploadUrl).toBeUndefined();

      // Exactly one DocumentVersion should exist for this path
      const versions = await db
        .select()
        .from(DocumentVersion)
        .where(
          and(
            eq(DocumentVersion.orgId, orgId),
            eq(DocumentVersion.path, "docs/idempotent.pdf"),
            isNull(DocumentVersion.deletedAt),
          ),
        );
      expect(versions).toHaveLength(1);
    });
  });
});
