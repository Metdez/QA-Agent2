import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import React from "react";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("chatHistory")} | Enlaye` };
}

function ChatHistoryLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col px-8 py-4">{children}</div>;
}

export default ChatHistoryLayout;
