import { Button } from "@/components/ui/button";
import { getOrganizationById } from "@/db/queries";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import Script from "next/script";
import { TutorialsNav } from "./_components/TutorialsNav";

type VideoItem = {
  titleKey:
    | "welcomeToEnlaye"
    | "projectChat"
    | "documentManagement"
    | "mobileApp"
    | "security"
    | "fieldManager"
    | "integrationSharePoint"
    | "integrationAutodeskForma";
  vimeoId: string;
  hash?: string;
};

const TUTORIAL_VIDEOS: VideoItem[] = [
  { titleKey: "welcomeToEnlaye", vimeoId: "1191589344", hash: "b1db7317da" },
  { titleKey: "projectChat", vimeoId: "1192418564", hash: "8a76acdb98" },
  { titleKey: "documentManagement", vimeoId: "1192424504", hash: "9af8342ca5" },
  { titleKey: "fieldManager", vimeoId: "1192628549", hash: "8e8b54e063" },
  {
    titleKey: "integrationSharePoint",
    vimeoId: "1192609254",
    hash: "a72a960ffd",
  },
  {
    titleKey: "integrationAutodeskForma",
    vimeoId: "1192682771",
    hash: "bfe93859fe",
  },
  { titleKey: "security", vimeoId: "1192599779", hash: "cc5e3a8591" },
  { titleKey: "mobileApp", vimeoId: "1192430978", hash: "42d6a7f58f" },
];

const toAnchorId = (titleKey: string) =>
  titleKey.replace(/([A-Z])/g, "-$1").toLowerCase();

export default async function HelpTutorialsPage(props: {
  params: Promise<{ org: string }>;
}) {
  const { org: orgId } = await props.params;
  const org = await getOrganizationById(orgId);
  if (!org) return notFound();

  const t = await getTranslations("helpTutorials");

  return (
    <div className="max-w-6xl mx-auto w-full min-w-0 p-8">
      <div className="mb-6">
        <Button variant="ghost" size="sm" className="gap-2 -ml-2" asChild>
          <Link href={`/${encodeURIComponent(orgId)}/help`}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {t("backToHelp")}
          </Link>
        </Button>
      </div>

      <div className="bg-white shadow-lg rounded-lg overflow-hidden w-full min-w-0">
        <div className="bg-[#0076BA] text-white p-6">
          <h1 className="text-2xl font-bold">{t("pageTitle")}</h1>
        </div>

        <div className="p-6 space-y-12">
          <TutorialsNav
            items={TUTORIAL_VIDEOS.map((video) => ({
              id: toAnchorId(video.titleKey),
              label: t(`videos.${video.titleKey}`),
            }))}
          />

          {TUTORIAL_VIDEOS.map((video) => (
            <div
              key={video.vimeoId}
              id={toAnchorId(video.titleKey)}
              className="scroll-mt-20 space-y-3"
            >
              <h2 className="text-lg font-semibold text-gray-800 ml-2">
                {t(`videos.${video.titleKey}`)}
              </h2>

              <div
                className="rounded-lg overflow-hidden"
                style={{ padding: "56.25% 0 0 0", position: "relative" }}
              >
                <iframe
                  src={`https://player.vimeo.com/video/${video.vimeoId}?${video.hash ? `h=${video.hash}&` : ""}badge=0&autopause=0&player_id=0&app_id=58479&title=0&byline=0&portrait=0&like=0&watchlater=0&vimeo_logo=0`}
                  allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media"
                  referrerPolicy="strict-origin-when-cross-origin"
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                  }}
                  title={t(`videos.${video.titleKey}`)}
                />
              </div>
            </div>
          ))}
          <Script src="https://player.vimeo.com/api/player.js" />
        </div>
      </div>
    </div>
  );
}
