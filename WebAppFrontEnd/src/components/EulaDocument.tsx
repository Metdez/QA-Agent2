import { EulaDocumentEn } from "@/components/EulaDocumentEn";
import { EulaDocumentEs } from "@/components/EulaDocumentEs";
import { EulaDocumentFr } from "@/components/EulaDocumentFr";
import { getLocale } from "next-intl/server";

export async function EulaDocument() {
  const locale = await getLocale();
  if (locale === "fr") {
    return <EulaDocumentFr />;
  }
  if (locale === "es") {
    return <EulaDocumentEs />;
  }
  return <EulaDocumentEn />;
}
