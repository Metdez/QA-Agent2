import type { Organization, Project } from "@/db/schema";
import type { ExternalFileItem } from "@/modules/document/transformFilesToTree";
import type { TreeNode } from "@/utils/file-tree";

export type SourceId = "autodesk" | "sharepoint" | "procore";
export type SourceChoice = SourceId | null;

export const SOURCE_IDS: readonly SourceId[] = [
  "autodesk",
  "sharepoint",
  "procore",
];

/** Translation key for integration name (integrations.*). */
export const SOURCE_INTEGRATION_NAME_KEYS: Record<SourceId, string> = {
  autodesk: "autodesk.name",
  sharepoint: "microsoft.name",
  procore: "procore.name",
};

export type UserSessions = {
  autodesk?: boolean;
  microsoft?: boolean;
};

export type ConnectYourFilesModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  org: Pick<Organization, "id" | "name">;
  project: Pick<Project, "id" | "name">;
  userSessions?: UserSessions;
};

/** Per-source config for the select-source step (cards). */
export type SourceCardConfig = {
  hasIntegration: boolean;
  /** When true, card is shown but not selectable (e.g. coming soon). */
  disabled?: boolean;
  /** When false, card is not clickable (user must connect account in settings first). */
  hasSession?: boolean;
};

/** Per-source config for the select-files step (tree + loading/error). */
export type SourceFilesConfig = {
  hasIntegration: boolean;
  files: TreeNode<ExternalFileItem>[] | undefined;
  loading: boolean;
  error: unknown;
  selectedKeys: string[];
  onSelectionChange: (keys: string[]) => void;
};
