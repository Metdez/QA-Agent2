import { cn } from "@/lib/utils";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

export { CopyResponseButton };

const CopyResponseButton = ({ textToCopy }: { textToCopy: string }) => {
  const t = useTranslations();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = () => {
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
  };

  return (
    <button
      onClick={handleCopy}
      className={cn(
        "flex cursor-pointer items-center gap-1 rounded-full border-2 border-transparent px-3 py-1 text-xs transition-all duration-300",
        "bg-slate-100 text-slate-700 dark:bg-[#363636] dark:text-gray-200",
        !copied && "hover:bg-slate-200 dark:hover:bg-[#404040]",
        copied &&
          "bg-green-500 text-white hover:bg-green-700 dark:bg-green-700 dark:text-gray-100 dark:hover:bg-green-900",
      )}
      aria-live="polite"
    >
      {copied ? (
        <Check className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Copy className="h-4 w-4" aria-hidden="true" />
      )}
      <span className="hidden md:inline">
        {copied ? t("copiedResponse") : t("copyResponse")}
      </span>
    </button>
  );
};
