import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("projectChat")} | Enlaye` };
}

const Page = () => null;
export default Page;
