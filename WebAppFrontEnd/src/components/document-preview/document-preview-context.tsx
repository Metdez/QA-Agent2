"use client";

import {
  getDocumentFileRedirectUrl,
  getPreprocessedFileUrl,
} from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import React, { useContext } from "react";

type State = {
  isDocumentPreviewOpen: boolean;
  isSidePanelOpen: boolean;
  isMainPanelOpen: boolean;
  currentPdfUrl?: string;
  currentFileName?: string;
  initialPage?: number | number[];
  provenance?: { page: number; bounding_box: number[] | null }[];
  incompatibleReason?: string;
};

const initialState: State = {
  isDocumentPreviewOpen: false,
  isSidePanelOpen: false,
  isMainPanelOpen: true,
  currentPdfUrl: undefined,
  currentFileName: undefined,
  initialPage: undefined,
  provenance: undefined,
  incompatibleReason: undefined,
};

type Action =
  | { type: "OPEN_DOCUMENT_PREVIEW" }
  | { type: "CLOSE_DOCUMENT_PREVIEW" }
  | { type: "OPEN_SIDE_PANEL" }
  | { type: "CLOSE_SIDE_PANEL" }
  | { type: "OPEN_MAIN_PANEL" }
  | { type: "CLOSE_MAIN_PANEL" }
  | {
      type: "SET_DOCUMENT";
      payload: {
        url: string;
        fileName: string;
        initialPage?: number | number[];
        provenance?: { page: number; bounding_box: number[] | null }[];
        incompatibleReason?: string;
      };
    };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "OPEN_DOCUMENT_PREVIEW":
      return { ...state, isDocumentPreviewOpen: true };
    case "CLOSE_DOCUMENT_PREVIEW":
      return { ...state, isDocumentPreviewOpen: false };
    case "OPEN_SIDE_PANEL":
      return { ...state, isSidePanelOpen: true };
    case "CLOSE_SIDE_PANEL":
      return { ...state, isSidePanelOpen: false };
    case "OPEN_MAIN_PANEL":
      return { ...state, isMainPanelOpen: true };
    case "CLOSE_MAIN_PANEL":
      return { ...state, isMainPanelOpen: false };
    case "SET_DOCUMENT":
      return {
        ...state,
        currentPdfUrl: action.payload.url,
        currentFileName: action.payload.fileName,
        initialPage: action.payload.initialPage,
        provenance: action.payload.provenance,
        incompatibleReason: action.payload.incompatibleReason,
      };
    default:
      return state;
  }
}

type DocumentLayoutContextProps = State & {
  openDocumentPreview: () => void;
  closeDocumentPreview: () => void;
  openSidePanel: () => void;
  closeSidePanel: () => void;
  openMainPanel: () => void;
  closeMainPanel: () => void;
  setDocument: (
    url: string,
    fileName: string,
    initialPage?: number | number[],
    incompatibleReason?: string,
  ) => void;
  handleDocumentOpen: (params: {
    documentId: string;
    versionId: string;
    fileName: string;
    initialPages?: number | number[];
    provenance?: { page: number; bounding_box: number[] | null }[];
    incompatibleReason?: string;
  }) => Promise<void>;
};

export const DocumentLayoutContext =
  React.createContext<DocumentLayoutContextProps | null>(null);

export function DocumentLayoutProvider({
  orgId,
  projectId,
  children,
}: {
  orgId: string;
  projectId: string;
  children: React.ReactNode;
}) {
  const [state, dispatch] = React.useReducer(reducer, initialState);

  const handleDocumentOpen = async ({
    documentId,
    versionId,
    fileName,
    initialPages,
    provenance,
    incompatibleReason,
  }: {
    documentId: string;
    versionId: string;
    fileName: string;
    initialPages?: number | number[];
    provenance?: { page: number; bounding_box: number[] | null }[];
    incompatibleReason?: string;
  }) => {
    try {
      // Check if PDF by extension
      const isPdf = fileName.toLowerCase().endsWith(".pdf");

      // Use the existing API helper to build the URL
      const url = getDocumentFileRedirectUrl(
        orgId,
        projectId,
        documentId,
        versionId,
      );

      try {
        if (isPdf) {
          // Open in PDF viewer
          dispatch({
            type: "SET_DOCUMENT",
            payload: {
              url,
              fileName,
              initialPage: initialPages,
              provenance,
              incompatibleReason,
            },
          });
          dispatch({ type: "OPEN_DOCUMENT_PREVIEW" });
        } else {
          const { url: preprocessedUrl } = await getPreprocessedFileUrl(
            orgId,
            projectId,
            documentId,
            versionId,
          );
          dispatch({
            type: "SET_DOCUMENT",
            payload: {
              url: preprocessedUrl,
              fileName,
              initialPage: initialPages,
              incompatibleReason,
            },
          });
          dispatch({ type: "OPEN_DOCUMENT_PREVIEW" });
        }
      } catch {
        window.open(url, "_blank");
      }
    } catch (error) {
      console.error("Error opening document", { err: error });
    }
  };

  const contextValue = React.useMemo<DocumentLayoutContextProps>(
    () => ({
      ...state,
      openDocumentPreview: () => dispatch({ type: "OPEN_DOCUMENT_PREVIEW" }),
      closeDocumentPreview: () => dispatch({ type: "CLOSE_DOCUMENT_PREVIEW" }),
      openSidePanel: () => dispatch({ type: "OPEN_SIDE_PANEL" }),
      closeSidePanel: () => dispatch({ type: "CLOSE_SIDE_PANEL" }),
      openMainPanel: () => dispatch({ type: "OPEN_MAIN_PANEL" }),
      closeMainPanel: () => dispatch({ type: "CLOSE_MAIN_PANEL" }),
      setDocument: (url, fileName, initialPage, incompatibleReason) =>
        dispatch({
          type: "SET_DOCUMENT",
          payload: { url, fileName, initialPage, incompatibleReason },
        }),
      handleDocumentOpen,
    }),
    [state],
  );

  return (
    <DocumentLayoutContext.Provider value={contextValue}>
      {children}
    </DocumentLayoutContext.Provider>
  );
}

export function useDocumentLayoutContext() {
  const context = useContext(DocumentLayoutContext);

  if (!context) {
    throw new Error(
      "useDocumentLayoutContext must be used within a DocumentLayoutProvider",
    );
  }

  return context;
}
