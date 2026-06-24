import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import type { DocumentSource } from "@/modules/document/DocumentTree/types";
import { SourceKind } from "@/modules/document/DocumentTree/types";

export function computeDocumentOrigins(
  documentVersions: DocumentItem["documentVersions"],
  labelsById: Record<string, string>,
  integrationLabels: { autodesk: string; microsoft: string },
): DocumentSource[] {
  const unique: DocumentSource[] = [];

  for (const v of documentVersions) {
    const base = v.origin;

    const fallbackLabel =
      base.kind === "AUTODESK"
        ? integrationLabels.autodesk
        : base.kind === "MICROSOFT"
          ? integrationLabels.microsoft
          : "Enlaye";

    const label =
      base.integrationId && labelsById[base.integrationId]
        ? labelsById[base.integrationId]
        : fallbackLabel;

    const originWithLabel: DocumentSource = {
      ...base,
      label,
    };

    if (
      !unique.some(
        (o) =>
          o.kind === originWithLabel.kind &&
          o.integrationId === originWithLabel.integrationId,
      )
    ) {
      unique.push(originWithLabel);
    }
  }

  const hasEnlaye = unique.some((o) => o.kind === SourceKind.ENLAYE);
  const hasOtherSource = unique.some((o) => o.kind !== SourceKind.ENLAYE);
  if (hasEnlaye && !hasOtherSource) {
    return [];
  }

  return unique;
}
