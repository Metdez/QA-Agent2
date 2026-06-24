import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import React from "react";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("fieldEventLog")} | Enlaye` };
}

const FieldEventLogLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="flex w-full min-h-0 flex-1 flex-col px-4 py-6">
      {children}
    </div>
  );
};

export default FieldEventLogLayout;
