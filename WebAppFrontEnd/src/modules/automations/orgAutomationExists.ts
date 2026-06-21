import { automation, db } from "@/db";
import { and, eq, isNull, ne } from "drizzle-orm";

export { orgAutomationExistsByTitle };

const orgAutomationExistsByTitle = async ({
  orgId,
  title,
  excludeAutomationId,
}: {
  orgId: string;
  title: string;
  /** Skip this automation id (used when renaming an existing automation). */
  excludeAutomationId?: string;
}): Promise<boolean> => {
  const [row] = await db
    .select({ id: automation.id })
    .from(automation)
    .where(
      and(
        eq(automation.orgId, orgId),
        eq(automation.title, title),
        isNull(automation.deletedAt),
        excludeAutomationId
          ? ne(automation.id, excludeAutomationId)
          : undefined,
      ),
    )
    .limit(1);

  return row !== undefined;
};
