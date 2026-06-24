import { chatSession, db } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { and, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ org: string; project: string; chatId: string }>;
}): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  try {
    const { org, project, chatId } = await params;
    const { userId } = await authorizeUser(org);

    const session = await db.query.chatSession.findFirst({
      where: and(
        eq(chatSession.id, chatId),
        eq(chatSession.orgId, org),
        eq(chatSession.projectId, project),
        eq(chatSession.userId, userId),
        isNull(chatSession.deletedAt),
      ),
      columns: { name: true },
    });

    const chatName = session?.name?.trim();
    return { title: `${chatName || t("projectChat")} | Enlaye` };
  } catch {
    // If the user doesn't have access or the session doesn't exist,
    // fall back to the generic Project Chat title.
    return { title: `${t("projectChat")} | Enlaye` };
  }
}

const Page = () => null;
export default Page;
