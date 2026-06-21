import { DocumentFiltersProvider } from "@/modules/DocumentManagement/useDocumentFilters";

export default function DocumentManagementLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DocumentFiltersProvider>{children}</DocumentFiltersProvider>;
}
