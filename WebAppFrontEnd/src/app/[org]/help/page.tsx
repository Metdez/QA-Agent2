import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight, Lightbulb, Video } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

const sectionRowClass = cn(
  "flex w-full min-w-0 items-center justify-between gap-3 p-4 text-left",
  "bg-gray-50 hover:bg-gray-100 transition-colors",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2",
  "cursor-pointer list-none [&::-webkit-details-marker]:hidden",
);

export default async function HelpPage(props: {
  params: Promise<{ org: string }>;
}) {
  const { org: orgId } = await props.params;

  const t = await getTranslations("promptHelp");

  const sections = [1, 2, 3, 4, 5, 6].map((i) => ({
    title: t(`sections.${i}.title`),
    bullets: [1, 2, 3].map((b) => t(`sections.${i}.bullets.${b}`)),
  }));

  return (
    <div className="max-w-4xl mx-auto w-full min-w-0 p-8">
      <div className="bg-white shadow-lg rounded-lg overflow-hidden w-full min-w-0">
        <div className="bg-[#0076BA] text-white p-6">
          <h1 className="text-2xl font-bold">{t("pageTitle")}</h1>
        </div>

        <div className="p-6 space-y-4">
          <details className="border border-gray-200 rounded-lg overflow-hidden w-full min-w-0 group">
            <summary className={sectionRowClass}>
              <div className="flex items-start gap-3 min-w-0">
                <div className="bg-amber-100 p-2 rounded-full shrink-0">
                  <Lightbulb className="w-5 h-5 text-amber-700" />
                </div>
                <div className="min-w-0">
                  <span className="font-semibold text-gray-800">
                    {t("bestPracticesTrigger")}
                  </span>
                  <p className="text-sm text-gray-600 mt-0.5">{t("title")}</p>
                </div>
              </div>
              <ChevronDown
                className="w-5 h-5 text-gray-500 shrink-0 transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <div className="border-t border-gray-200 p-6 space-y-6 w-full min-w-0">
              {sections.map((section, index) => (
                <div key={index}>
                  <h2 className="text-xl font-semibold text-gray-800 mb-3">
                    {section.title}
                  </h2>
                  <ul className="list-disc pl-6 space-y-2 text-gray-700">
                    {section.bullets.map((bullet, bulletIndex) => (
                      <li
                        key={bulletIndex}
                        className={
                          bulletIndex === 2 ? "italic text-gray-600" : ""
                        }
                      >
                        {bullet}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <div className="mt-2 p-4 bg-blue-50 rounded-lg">
                <p className="text-gray-800 font-medium">
                  {t("remember")}{" "}
                  <a
                    href="mailto:support@enlaye.com"
                    className="text-blue-600 hover:text-blue-800 underline"
                  >
                    support@enlaye.com
                  </a>
                  .
                </p>
              </div>
            </div>
          </details>

          <div className="border border-gray-200 rounded-lg overflow-hidden w-full min-w-0">
            <Link
              href={`/${orgId}/help/tutorials`}
              className={cn(
                sectionRowClass,
                "text-inherit no-underline hover:no-underline",
              )}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="bg-blue-100 p-2 rounded-full shrink-0">
                  <Video className="w-5 h-5 text-blue-600" />
                </div>
                <div className="min-w-0">
                  <span className="font-semibold text-gray-800">
                    {t("tutorialsTrigger")}
                  </span>
                  <p className="text-sm text-gray-600 mt-0.5">
                    {t("tutorialsTitle")}
                  </p>
                </div>
              </div>
              <ChevronRight
                className="w-5 h-5 text-gray-500 shrink-0"
                aria-hidden
              />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
