import { EulaDocument } from "@/components/EulaDocument";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

export default async function EulaPage() {
  const t = await getTranslations("resources");

  return (
    <div className="mx-auto max-w-4xl p-8">
      <div className="overflow-hidden rounded-lg bg-white shadow-lg">
        <div className="bg-[#0076BA] p-6 text-white">
          <h1 className="text-2xl font-bold">{t("eula.pageTitle")}</h1>
          <p className="mt-2 text-blue-100">{t("eula.pageDescription")}</p>
        </div>

        <div className="space-y-6 p-6">
          <EulaDocument />

          <Link
            href="resources"
            className="inline-flex items-center text-[#0076BA] hover:text-blue-900"
          >
            {t("eula.backToResources")}
          </Link>
        </div>
      </div>
    </div>
  );
}
