import { Card, CardHeader } from "@/components/ui/card";
import { useTranslations } from "next-intl";

export function PdfErrorScreen() {
  const t = useTranslations();
  return (
    <Card className="flex min-w-4xl border-red-500">
      <CardHeader>
        <div className="text-lg font-semibold text-red-600">
          {t("failedToLoadPdf")}
        </div>
      </CardHeader>
    </Card>
  );
}
