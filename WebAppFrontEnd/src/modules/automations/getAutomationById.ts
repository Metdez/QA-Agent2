import { automation, db } from "@/db";
import { NotFoundError } from "@/utils/api-errors";
import { and, eq, isNull } from "drizzle-orm";

export { getAutomationById };

const getAutomationById = async ({
  orgId,
  automationId,
}: {
  orgId: string;
  automationId: string;
}) => {
  const [row] = await db
    .select()
    .from(automation)
    .where(
      and(
        eq(automation.id, automationId),
        eq(automation.orgId, orgId),
        isNull(automation.deletedAt),
      ),
    )
    .limit(1);

  if (!row) throw new NotFoundError("Automation not found.");

  return row;
};
