/**
 * Mock factory for @/lib/auth.
 *
 * Mocks authorizeUser at the Clerk boundary while still performing the real
 * org DB lookup, so maxProjects (and any other org fields) always reflect the
 * actual database state. This prevents Clerk SDK packages from being imported,
 * which would otherwise leave open handles and prevent Jest from exiting.
 *
 * Usage:
 *
 *   import { setMockUserId } from "@/tests/mocks/auth";
 *
 *   jest.mock("@/lib/auth", () => jest.requireActual("@/tests/mocks/auth").authMock);
 *
 *   beforeAll(() => setMockUserId(userId));
 */

import { getOrganizationById } from "@/db/queries";
import type { authorizeUser } from "@/lib/auth";

let mockUserId = "";

export function setMockUserId(id: string) {
  mockUserId = id;
}

export const authMock = {
  authorizeUser: jest.fn(
    async (orgId: string): ReturnType<typeof authorizeUser> => {
      const org = await getOrganizationById(orgId);
      return {
        userId: mockUserId,
        user: { id: mockUserId } as never,
        org: org!,
      };
    },
  ),
};
