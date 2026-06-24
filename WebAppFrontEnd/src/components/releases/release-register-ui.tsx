import type { RegisteredRelease } from "@/lib/release-register";
import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { FC, ReactNode } from "react";

export type ReleaseRegisterUiVariant = "marketing" | "changelog";

const ARTICLE_STYLES: Record<
  ReleaseRegisterUiVariant,
  {
    articleBorder: string;
    flatHeadingBorder: string;
    listMarker: string;
    iconBox: string;
  }
> = {
  marketing: {
    articleBorder: "border-violet-100",
    flatHeadingBorder: "border-violet-100",
    listMarker: "marker:text-violet-300",
    iconBox: "bg-violet-50 text-violet-800 ring-1 ring-violet-200/80",
  },
  changelog: {
    articleBorder: "border-gray-200",
    flatHeadingBorder: "border-gray-200",
    listMarker: "marker:text-gray-400",
    iconBox: "bg-amber-100 text-amber-800 ring-1 ring-amber-200/80",
  },
};

const PAGE_STYLES: Record<
  ReleaseRegisterUiVariant,
  {
    heroSection: string;
    heroTitle: string;
    heroDescription: string;
    footerBorder: string;
    backLink: string;
  }
> = {
  marketing: {
    heroSection: "bg-violet-700 px-6 py-6 text-white sm:px-8 sm:py-8",
    heroTitle: "",
    heroDescription: "text-violet-100",
    footerBorder: "border-violet-50",
    backLink: "text-violet-700 hover:text-violet-950",
  },
  changelog: {
    heroSection: "bg-amber-700 p-6 sm:px-8 sm:py-8",
    heroTitle: "text-white",
    heroDescription: "text-amber-100",
    footerBorder: "border-gray-100",
    backLink: "text-amber-800 hover:text-amber-950",
  },
};

const renderRichMarkdownLine = (text: string): ReactNode => {
  const parts = text.split(/(~~[^~]+~~)/g);
  return parts.map((part, i) =>
    /^~~[^~]+~~$/.test(part) ? (
      <del key={i} className="text-gray-400">
        {part.slice(2, -2)}
      </del>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
};

type ParsedSegment =
  | { type: "heading"; text: string }
  | { type: "bullets"; items: string[] };

const parseFlatMarkdownBody = (raw: string): ParsedSegment[] => {
  const lines = raw.split("\n").map((l) => l.replace(/\s+$/, ""));
  const segments: ParsedSegment[] = [];
  let curBullets: string[] = [];

  const flushBullets = () => {
    if (curBullets.length) {
      segments.push({ type: "bullets", items: curBullets });
      curBullets = [];
    }
  };

  for (const line of lines) {
    if (!line.trim()) continue;
    const m = line.match(/^[-•]\s+(.*)$/);
    if (m) {
      curBullets.push(m[1].trim());
      continue;
    }
    flushBullets();
    segments.push({ type: "heading", text: line.trim() });
  }
  flushBullets();
  return segments;
};

export const FlatReleaseMarkdownBody: FC<{
  text: string;
  variant: ReleaseRegisterUiVariant;
}> = ({ text, variant }) => {
  const s = ARTICLE_STYLES[variant];
  return (
    <div className="mt-6 space-y-6">
      {parseFlatMarkdownBody(text).map((segment, index) =>
        segment.type === "heading" ? (
          <p
            key={`h-${index}`}
            className={`sticky top-[calc(var(--header-height)+0.5rem)] z-10 -mx-1 border-b ${s.flatHeadingBorder} bg-white px-1 py-2 text-base font-semibold tracking-tight text-gray-900`}
          >
            {segment.text}
          </p>
        ) : (
          <ul
            key={`ul-${index}`}
            className={`list-disc space-y-3 pl-5 text-gray-700 ${s.listMarker}`}
          >
            {segment.items.map((item, itemIndex) => (
              <li key={itemIndex} className="leading-relaxed pl-1">
                {renderRichMarkdownLine(item)}
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
};

export const useReleaseRegisterArticleCopy = (
  release: RegisteredRelease,
  variant: ReleaseRegisterUiVariant,
): { bodyText: string; dateLabel: string } => {
  const trMarketing = useTranslations("releaseInformation.releases");
  const trChangelog = useTranslations("changeLog.releases");

  if (variant === "marketing") {
    const k = release.marketingI18n;
    return {
      bodyText: trMarketing(k.releaseMarketingSummary),
      dateLabel: trMarketing(k.releaseDate),
    };
  }

  const k = release.changeLogI18n;
  return {
    bodyText: trChangelog(k.releaseChangeLog),
    dateLabel: trChangelog(k.releaseDate),
  };
};

export const RegisteredReleaseArticle: FC<{
  release: RegisteredRelease;
  variant: ReleaseRegisterUiVariant;
}> = ({ release, variant }) => {
  const { bodyText, dateLabel } = useReleaseRegisterArticleCopy(
    release,
    variant,
  );
  const s = ARTICLE_STYLES[variant];
  const Icon = release.icon;

  return (
    <article
      className={`grid gap-8 border-b ${s.articleBorder} py-12 last:border-b-0 lg:grid-cols-12 lg:gap-14 lg:py-14`}
    >
      <div className="lg:col-span-4">
        <div className="lg:sticky lg:top-[calc(var(--header-height)+0.5rem)] lg:z-10 lg:bg-white lg:pb-2">
          <div className="flex gap-4">
            {Icon && (
              <span
                className={`flex size-14 shrink-0 items-center justify-center rounded-xl ${s.iconBox}`}
                aria-hidden
              >
                <Icon className="size-7" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="text-2xl font-semibold tracking-tight text-gray-900">
                {release.releaseName}
              </h2>
              <p className="mt-1 text-sm text-gray-500">{dateLabel}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="lg:col-span-8">
        <FlatReleaseMarkdownBody text={bodyText} variant={variant} />
      </div>
    </article>
  );
};

export const ReleaseRegisterPageLayout: FC<{
  variant: ReleaseRegisterUiVariant;
  heroIcon: LucideIcon;
  title: string;
  description: string;
  backLabel: string;
  children: ReactNode;
}> = ({
  variant,
  heroIcon: HeroIcon,
  title,
  description,
  backLabel,
  children,
}) => {
  const page = PAGE_STYLES[variant];

  const heroBlock = (
    <div className={page.heroSection}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
        <div
          className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/35 sm:size-16"
          aria-hidden
        >
          <HeroIcon className="size-8 text-white sm:size-9" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className={`text-2xl font-bold sm:text-3xl ${page.heroTitle}`}>
            {title}
          </h1>
          <p className={`mt-2 max-w-2xl ${page.heroDescription}`}>
            {description}
          </p>
        </div>
      </div>
    </div>
  );

  const footer = (
    <div className={`border-t ${page.footerBorder} py-8`}>
      <Link
        href="resources"
        className={`inline-flex items-center ${page.backLink}`}
      >
        {backLabel}
      </Link>
    </div>
  );

  if (variant === "marketing") {
    return (
      <div className="mx-auto max-w-6xl p-6 sm:p-8">
        <div className="overflow-hidden rounded-t-lg shadow-lg">
          {heroBlock}
        </div>

        <div className="rounded-b-lg bg-white px-4 shadow-lg sm:px-8 lg:px-12">
          {children}
          {footer}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl p-6 sm:p-8">
      <div className="rounded-lg bg-white shadow-lg">
        {heroBlock}
        <div className="bg-white px-4 sm:px-8 lg:px-12">
          {children}
          {footer}
        </div>
      </div>
    </div>
  );
};
