import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

export { BackLink };

const BackLink = ({ href }: { href: string }) => {
  const t = useTranslations();

  return (
    <Link
      href={href}
      className="text-sm text-blue-500 hover:text-blue-600 flex items-center gap-2 mb-2"
    >
      <ChevronLeft className="w-3" /> {t("back")}
    </Link>
  );
};
