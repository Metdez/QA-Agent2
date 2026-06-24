import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
export { SourcesPanel };
export type { SourcesPanelProps };

export const getFileName = (source: string) => source.split("/").pop() || "";

// Display-focused types decoupled from database schema
type DocumentVersionInfo = {
  id: string;
  documentId: string;
  path: string;
};

type SubchunkInfo = {
  content: string;
  headings: string[] | null;
  provenance:
    | {
        page: number;
        bounding_box: number[] | null;
      }[]
    | null;
};

export type UsedSource = {
  documentVersion: DocumentVersionInfo;
  subchunk: SubchunkInfo;
};

export type SelectedSource = {
  documentVersion: DocumentVersionInfo;
};

export type SourcesPanelData = {
  usedSources: UsedSource[];
  selectedSources: SelectedSource[];
};

type SourcesPanelProps = {
  onClose: () => void;
  data: SourcesPanelData;
  focusSourceIndex?: number;
  onDocumentClick: (context: {
    documentId: string;
    versionId: string;
    fileName: string;
    pages?: number[];
    provenance?: { page: number; bounding_box: number[] | null }[];
  }) => void;
};

const SourcesPanel: React.FC<SourcesPanelProps> = ({
  onClose,
  data,
  focusSourceIndex,
  onDocumentClick,
}) => {
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const t = useTranslations();
  // Compute files from the question that were not used among retrieved contexts
  const unusedSources = useMemo(() => {
    const usedPaths = new Set(
      data.usedSources.map((s) => s.documentVersion.path),
    );
    return data.selectedSources.filter(
      (s) => !usedPaths.has(s.documentVersion.path),
    );
  }, [data]);

  // When focusSourceIndex changes, scroll that card into view and briefly highlight it
  useEffect(() => {
    if (!focusSourceIndex || !scrollRef.current) return;
    const el = scrollRef.current.querySelector(
      `[data-source-index="${focusSourceIndex}"]`,
    ) as HTMLElement | null;
    if (!el) return;

    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlighted(focusSourceIndex);

    const timeout = setTimeout(() => setHighlighted(null), 1500);
    return () => clearTimeout(timeout);
  }, [focusSourceIndex]);

  return (
    <Card className="no-scrollbar flex h-full min-h-0 w-full flex-1 flex-col overflow-y-auto rounded-xl border p-4 shadow-lg">
      <Tabs defaultValue="used">
        <div className="sticky top-0 z-10 flex justify-between gap-2 bg-card pb-2">
          <TabsList>
            <TabsTrigger value="used" className="cursor-pointer">
              <span className="w-full truncate">{t("usedSources")}</span>
            </TabsTrigger>
            <TabsTrigger value="unused" className="cursor-pointer">
              <span className="w-full truncate">{t("unusedSources")}</span>
            </TabsTrigger>
          </TabsList>
          <Button
            onClick={() => {
              onClose();
            }}
            className="dark:text-white"
            variant="ghost"
          >
            <X />
          </Button>
        </div>

        <TabsContent value="used">
          <div ref={scrollRef} className="space-y-4">
            {data.usedSources.length > 0 ? (
              data.usedSources.map((source, index) => {
                const idx = index + 1;
                const isHighlighted = highlighted === idx;
                const fileName = getFileName(source.documentVersion.path);
                const section = source.subchunk.headings?.join(" > ");
                const pages = source.subchunk.provenance
                  ? [...new Set(source.subchunk.provenance.map((p) => p.page))]
                  : null;

                return (
                  <Card
                    key={idx}
                    data-source-index={idx}
                    className={isHighlighted ? "ring-2 ring-sky-400" : ""}
                  >
                    <CardHeader>
                      <CardTitle>
                        {t("source")}: {idx}: {fileName}
                      </CardTitle>
                      <CardDescription className="flex justify-between">
                        <div className="text-xs">
                          {t("source")}: {section}
                        </div>

                        <div className="text-xs">
                          {t("page")}: {pages?.join(", ")}
                        </div>
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="line-clamp-3 text-sm leading-relaxed">
                      {source.subchunk.content}
                    </CardContent>
                    <CardFooter>
                      <Button
                        className="text-blue-600"
                        variant="link"
                        onClick={() =>
                          onDocumentClick({
                            documentId: source.documentVersion.documentId,
                            versionId: source.documentVersion.id,
                            fileName,
                            pages: pages ?? undefined,
                            provenance: source.subchunk.provenance ?? undefined,
                          })
                        }
                      >
                        {t("goToDocument")}
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })
            ) : (
              <div className="text-sm text-gray-500">
                {t("noSourcesAvailable")}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="unused">
          <div className="space-y-2">
            {unusedSources.length > 0 ? (
              unusedSources.map((source, index) => {
                const fileName = getFileName(source.documentVersion.path);
                return (
                  <Card key={index}>
                    <CardHeader>
                      <CardTitle>{fileName}</CardTitle>
                    </CardHeader>
                    <CardFooter>
                      <Button
                        className="text-blue-600"
                        variant="link"
                        onClick={() =>
                          onDocumentClick({
                            documentId: source.documentVersion.documentId,
                            versionId: source.documentVersion.id,
                            fileName,
                          })
                        }
                      >
                        {t("goToDocument")}
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })
            ) : (
              <div className="text-sm text-gray-500">
                {t("noUnusedSourcesAvailable")}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </Card>
  );
};
