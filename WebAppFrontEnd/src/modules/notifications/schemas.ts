import { OrganizationMembership } from "@clerk/nextjs/server";
import type { OrganizationJSON } from "@clerk/shared/types";

// Organization summary from Clerk API
export type OrgSummary = Pick<OrganizationJSON, "id" | "slug">;

// Membership public metadata from Clerk
export type MembershipPublicMetadata = {
  projects?: string[];
  projectRoles?: Record<string, string>;
};

// Helper functions using native types
export function extractUserId(
  membership: OrganizationMembership,
): string | null {
  // Clerk uses public_user_data.user_id in the API response
  return membership.publicUserData?.userId || null;
}

export function extractRole(membership: OrganizationMembership): string | null {
  return membership.role || null;
}

export function extractPublicMetadata(
  membership: OrganizationMembership,
): MembershipPublicMetadata | null {
  return membership.publicMetadata;
}
