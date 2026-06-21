import dynamic from "next/dynamic";

export const DocumentPreview = dynamic(
  () =>
    import("./document-preview.client").then((m) => m.DocumentPreviewComponent),
  { ssr: false },
);
