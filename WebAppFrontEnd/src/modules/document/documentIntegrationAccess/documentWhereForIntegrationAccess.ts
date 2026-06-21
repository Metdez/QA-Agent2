import { Column, and, inArray, isNull, or } from "drizzle-orm";

import type { DocumentIntegrationAccess } from "./types";

type IntegrationColumns = {
  microsoftIntegrationId: Column;
  autodeskIntegrationId: Column;
};

const columnVisibleForProvider = (
  column: Column,
  allowedIds: readonly string[],
) => {
  if (allowedIds.length === 0) {
    return isNull(column);
  }

  return or(isNull(column), inArray(column, [...allowedIds]));
};

export const documentWhereForIntegrationAccess = (
  table: IntegrationColumns,
  accessibleIntegrations: DocumentIntegrationAccess,
) => {
  return and(
    columnVisibleForProvider(
      table.microsoftIntegrationId,
      accessibleIntegrations.microsoft,
    ),
    columnVisibleForProvider(
      table.autodeskIntegrationId,
      accessibleIntegrations.autodesk,
    ),
  );
};
