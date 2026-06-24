import { Button } from "@/components/ui/button";
import { CardHeader, CardTitle } from "@/components/ui/card";
import { Download, Expand, File, Shrink, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

interface DocumentHeaderProps {
  fileName: string;
  currentPage: number;
  numPages?: number;
  onDownload?: () => void;
  onExpand?: () => void;
  onClose?: () => void;
}

export const DocumentHeader = function DocumentHeader({
  fileName,
  currentPage,
  numPages,
  onDownload,
  onExpand,
  onClose,
}: DocumentHeaderProps) {
  const t = useTranslations();
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  return (
    <CardHeader>
      <CardTitle className="flex w-full min-w-0 items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <File className="h-4 w-4 flex-shrink-0" />
          <h1 className="min-w-0 flex-1 truncate text-sm">{fileName}</h1>
          {numPages && (
            <span className="text-muted-foreground text-sm whitespace-nowrap">
              {t("page")} {currentPage} {t("of")} {numPages}
            </span>
          )}
        </div>
        <div className="flex flex-shrink-0 items-center gap-1">
          <Button variant="ghost" onClick={onDownload}>
            <Download />
          </Button>
          <Button
            variant="ghost"
            className="hidden sm:block"
            onClick={() => {
              if (onExpand) {
                onExpand();
                setIsExpanded(!isExpanded);
              }
            }}
          >
            {isExpanded ? <Shrink /> : <Expand />}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            <X />
          </Button>
        </div>
      </CardTitle>
    </CardHeader>
  );
};
