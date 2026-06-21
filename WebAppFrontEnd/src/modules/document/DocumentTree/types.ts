export enum SourceKind {
  ENLAYE = "ENLAYE",
  AUTODESK = "AUTODESK",
  MICROSOFT = "MICROSOFT",
}

export type DocumentSource = {
  kind: SourceKind;
  integrationId?: string;
  label?: string;
};

export type SimilarDocumentVersionRef = {
  path: string;
};
