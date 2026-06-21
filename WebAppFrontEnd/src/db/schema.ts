import { ChatAIModel } from "@/lib/chatAiModel";
import { isNull, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  point,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const organization = pgTable("organization", {
  id: uuid()
    .primaryKey()
    .notNull()
    .default(sql`gen_random_uuid()`),
  clerkId: text("clerk_id").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  isInternal: boolean("is_internal").notNull().default(false),
  name: text().notNull(),
  maxProjects: integer("max_projects"),
});

export type Organization = typeof organization.$inferSelect;

export const currencyType = pgEnum("currency_type", ["USD", "EUR", "CAD"]);

export const project = pgTable(
  "project",
  {
    id: uuid()
      .primaryKey()
      .notNull()
      .default(sql`gen_random_uuid()`),
    orgId: uuid("organization_id").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    name: text().notNull(),
    displayName: text("display_name").notNull(),

    projectNumber: text("project_number"),
    clientType: text("client_type"),
    address: text("address"),
    timeZone: text("time_zone"),
    startDate: timestamp("start_date"),
    endDate: timestamp("end_date"),
    value: doublePrecision("value"),
    currency: currencyType("currency"),
    projectIndexEnabled: boolean("project_index_enabled")
      .notNull()
      .default(false),
  },
  (table) => [
    foreignKey({
      columns: [table.orgId],
      foreignColumns: [organization.id],
      name: "project_organization_fkey",
    }),
  ],
);

export const microsoftIntegration = pgTable(
  "microsoft_integration",
  {
    id: uuid()
      .primaryKey()
      .notNull()
      .default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").notNull(),

    siteId: text("site_id").notNull(),
    driveId: text("drive_id").notNull(),
    siteName: text("site_name").notNull(),
    driveName: text("drive_name").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.projectId],
      foreignColumns: [project.id],
      name: "microsoft_integration_project_id_fkey",
    }).onDelete("cascade"),
    uniqueIndex("microsoft_integration_project_id_microsoft_unique").on(
      table.projectId,
      table.siteId,
      table.driveId,
    ),
  ],
);

export const autodeskIntegration = pgTable(
  "autodesk_integration",
  {
    id: uuid()
      .primaryKey()
      .notNull()
      .default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").notNull(),

    accProjectId: text("acc_project_id").notNull(),
    accHubId: text("acc_hub_id").notNull(),
    accProjectName: text("acc_project_name").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.projectId],
      foreignColumns: [project.id],
      name: "autodesk_integration_project_id_fkey",
    }).onDelete("cascade"),
    uniqueIndex("autodesk_integration_unique").on(
      table.projectId,
      table.accProjectId,
    ),
  ],
);

export type Project = typeof project.$inferSelect;

export const chatSessionType = pgEnum("chat_session_type", ["PROJECT"]);

export const chatSession = pgTable(
  "chat_session",
  {
    id: uuid()
      .primaryKey()
      .notNull()
      .default(sql`gen_random_uuid()`),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    name: text().notNull(),
    userId: uuid("user_id").notNull(),
    type: chatSessionType().notNull(),
    orgId: uuid("organization_id").notNull(),
    projectId: uuid("project_id").notNull(),
    deletedAt: timestamp("deleted_at"),
    isStarred: boolean("is_starred").notNull().default(false),
  },
  (table) => [
    index("idx_chat_session_user_id")
      .on(table.userId, table.projectId)
      .where(isNull(table.deletedAt)),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "chatSession_userId_fkey",
    }),
    foreignKey({
      columns: [table.orgId],
      foreignColumns: [organization.id],
      name: "chatSession_organization_id_fkey",
    }),
    foreignKey({
      columns: [table.projectId],
      foreignColumns: [project.id],
      name: "chatSession_project_id_fkey",
    }).onDelete("cascade"),
  ],
);

export const feedbackType = pgEnum("feedback_type", ["POSITIVE", "NEGATIVE"]);

export const chatAiModel = pgEnum("chat_ai_model", [
  ChatAIModel.Sonnet,
  ChatAIModel.Haiku,
]);

export const projectChatMessage = pgTable(
  "project_chat_message",
  {
    id: uuid()
      .primaryKey()
      .notNull()
      .default(sql`gen_random_uuid()`),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    chatSessionId: uuid("chat_session_id").notNull(),
    query: text().notNull(),
    response: text().notNull(),
    model: chatAiModel("model"),
    feedback: feedbackType(),
    usedProjectIndex: boolean("used_project_index").notNull().default(false),
  },
  (table) => [
    foreignKey({
      columns: [table.chatSessionId],
      foreignColumns: [chatSession.id],
      name: "ProjectChatMessage_chatSessionId_fkey",
    }).onDelete("cascade"),
    index("idx_project_chat_message_chat_session_id").on(table.chatSessionId),
  ],
);

export const priority = pgEnum("priority", ["LOW", "MEDIUM", "HIGH"]);

export const fieldEventStatus = pgEnum("field_event_status", [
  "DRAFT",
  "OPEN",
  "CLOSED",
]);

export const fieldEvent = pgTable(
  "field_event",
  {
    id: uuid()
      .primaryKey()
      .notNull()
      .default(sql`gen_random_uuid()`),
    status: fieldEventStatus().notNull().default("OPEN"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    location: text(),
    dueDate: timestamp("due_date"),
    userId: uuid("user_id").notNull(),
    orgId: uuid("organization_id").notNull(),
    projectId: uuid("project_id").notNull(),
    priority: priority().notNull(),
    userNotes: text("user_notes"),
    userVoiceTranscript: text("user_voice_transcript"),
    description: text().notNull(),
    title: text().notNull(),
    type: text(),
    matchedPotentialRisk: text("matched_potential_risk").notNull(),
    enlayeRiskClassification: text("enlaye_risk_classification").notNull(),
    accIssueTypeId: text("acc_issue_type_id"),
    accIssueSubtypeLabel: text("acc_issue_subtype_label"),
    accIssueSubtypeId: text("acc_issue_subtype_id"),
    accRootCauseId: text("acc_root_cause_id"),
    pictureUrls: text("picture_urls").array().notNull(),
    accRootCauseLabel: text("acc_root_cause_label"),
    accRootCauseCategoryId: text("acc_root_cause_category_id"),
    gpsLocation: point(),
    synthesis: text("synthesis"),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "Event_userId_fkey",
    }),
    foreignKey({
      columns: [table.orgId],
      foreignColumns: [organization.id],
      name: "event_organization_id_fkey",
    }),
    foreignKey({
      columns: [table.projectId],
      foreignColumns: [project.id],
      name: "event_project_id_fkey",
    }).onDelete("cascade"),
  ],
);

export type FieldEvent = typeof fieldEvent.$inferSelect;

export const autodeskSession = pgTable(
  "autodesk_session",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull().unique(),
    accessToken: text("access_token").notNull(),
    refreshToken: text("refresh_token").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "autodesk_userId_fkey",
    }),
  ],
);

export const microsoftSession = pgTable(
  "microsoft_session",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull().unique(),
    accessToken: text("access_token").notNull(),
    refreshToken: text("refresh_token").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "microsoft_userId_fkey",
    }),
  ],
);

export const addedFileStatus = pgEnum("added_file_status", [
  "UPLOADING",
  "INCOMPATIBLE",
  "PROCESSING",
  "COMPLETE",
  "ERROR",
]);

export type AddedFileStatus = (typeof addedFileStatus.enumValues)[number];

export const INCOMPATIBLE_FILE_REASON = {
  fileTooLarge: "fileTooLarge",
  unsupportedExtension: "unsupportedExtension",
  passwordProtected: "passwordProtected",
} as const;

export type IncompatibleFileReason =
  (typeof INCOMPATIBLE_FILE_REASON)[keyof typeof INCOMPATIBLE_FILE_REASON];

export const notificationSeverity = pgEnum("notification_severity", [
  "INFO",
  "WARNING",
  "URGENT",
]);

export const notificationCategory = pgEnum("notification_category", [
  "REVIEW_REQUIRED",
  "STATUS_UPDATE",
  "PLATFORM_UPDATE",
  "TIPS",
]);

export const user = pgTable("user", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  clerkId: text("clerk_id").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  name: text(),
  email: text(),
  // Notification state
  notificationLastSeenAt: timestamp("notification_last_seen_at"),
  // Notification preferences
  notificationMutedCategories: notificationCategory(
    "notification_muted_categories",
  ).array(),
  notificationMinSeverity: notificationSeverity("notification_min_severity"),
  notificationPreferencesCreatedAt: timestamp(
    "notification_preferences_created_at",
  ),
  notificationPreferencesUpdatedAt: timestamp(
    "notification_preferences_updated_at",
  ),
  acceptedEula: boolean("accepted_eula").notNull().default(false),
  eulaAcceptedAt: timestamp("eula_accepted_at"),
  eulaAcceptedLocale: text("eula_accepted_locale"),

  lastActiveAt: timestamp("last_active_at").notNull().defaultNow(),
});

export const userPushSubscription = pgTable(
  "user_push_subscription",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    userId: uuid("user_id").notNull(),
    deviceId: text("device_id").notNull(),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),

    userAgent: text("user_agent"),
    isActive: boolean("is_active").notNull().default(true),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at"),
    disabledAt: timestamp("disabled_at"),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "user_push_subscription_userId_fkey",
    }).onDelete("cascade"),

    uniqueIndex("user_push_sub_user_device_unique").on(
      table.userId,
      table.deviceId,
    ),

    uniqueIndex("user_push_subscription_user_endpoint_unique").on(
      table.userId,
      table.endpoint,
    ),

    index("idx_user_push_subscription_userId").on(table.userId),
    index("idx_user_push_subscription_active").on(table.isActive),
  ],
);

export type UserPushSubscription = typeof userPushSubscription.$inferSelect;

export const notification = pgTable(
  "notification",
  {
    id: uuid()
      .primaryKey()
      .notNull()
      .default(sql`gen_random_uuid()`),
    createdAt: timestamp("created_at").notNull().defaultNow(),

    userId: uuid("user_id").notNull(),
    organizationId: uuid("organization_id").notNull(),
    projectId: uuid("project_id").notNull(),

    type: text().notNull(),
    severity: notificationSeverity().notNull().default("INFO"),
    category: notificationCategory().notNull().default("STATUS_UPDATE"),

    title: text().notNull(),
    body: text(),
    linkUrl: text("link_url"),
    source: text(),
    meta: jsonb(),

    readAt: timestamp("read_at"),
  },
  (t) => [
    index("idx_notification_user_created").on(t.userId, t.createdAt),
    index("idx_notification_user_read_created").on(
      t.userId,
      t.readAt,
      t.createdAt,
    ),
    index("idx_notification_scope").on(t.organizationId, t.projectId),

    foreignKey({
      columns: [t.userId],
      foreignColumns: [user.id],
      name: "notification_userId_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.organizationId],
      foreignColumns: [organization.id],
      name: "notification_organizationId_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.projectId],
      foreignColumns: [project.id],
      name: "notification_projectId_fkey",
    }).onDelete("cascade"),
  ],
);

export const Document = pgTable(
  "document",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    orgId: uuid("organization_id").notNull(),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    deletedAt: timestamp("deleted_at"),

    createdBy: uuid("created_by").notNull(),
    updatedBy: uuid("updated_by").notNull(),
    deletedBy: uuid("deleted_by"),

    currentVersionId: uuid("current_version_id"),
    projectId: uuid("project_id"),

    autodeskIntegrationId: uuid("autodesk_integration_id"),
    microsoftIntegrationId: uuid("microsoft_integration_id"),
  },
  (table) => [
    index("idx_document_project_id")
      .on(table.projectId)
      .where(isNull(table.deletedAt)),
    foreignKey({
      columns: [table.projectId],
      foreignColumns: [project.id],
      name: "document_project_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.orgId],
      foreignColumns: [organization.id],
      name: "document_organization_id_fkey",
    }).onUpdate("cascade"),
    foreignKey({
      columns: [table.autodeskIntegrationId],
      foreignColumns: [autodeskIntegration.id],
      name: "document_autodesk_integration_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    foreignKey({
      columns: [table.microsoftIntegrationId],
      foreignColumns: [microsoftIntegration.id],
      name: "document_microsoft_integration_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [user.id],
      name: "document_created_by_fkey",
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [user.id],
      name: "document_updated_by_fkey",
    }),
    foreignKey({
      columns: [table.deletedBy],
      foreignColumns: [user.id],
      name: "document_deleted_by_fkey",
    }),
  ],
);

export type Document = typeof Document.$inferSelect;

export const DocumentVersion = pgTable(
  "document_version",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    orgId: uuid("organization_id").notNull(),
    documentId: uuid("document_id").notNull(),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    deletedAt: timestamp("deleted_at"),

    path: text().notNull(),
    fileId: uuid("file_id").notNull(),

    uploadedBy: uuid("uploaded_by").notNull(),
    deletedBy: uuid("deleted_by"),
  },
  (table) => [
    foreignKey({
      columns: [table.documentId],
      foreignColumns: [Document.id],
      name: "document_version_document_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.fileId],
      foreignColumns: [File.id],
      name: "document_version_file_id_fkey",
    }),
    foreignKey({
      columns: [table.orgId],
      foreignColumns: [organization.id],
      name: "document_version_organization_id_fkey",
    }),
    foreignKey({
      columns: [table.uploadedBy],
      foreignColumns: [user.id],
      name: "document_version_uploaded_by_fkey",
    }),
    foreignKey({
      columns: [table.deletedBy],
      foreignColumns: [user.id],
      name: "document_version_deleted_by_fkey",
    }),
  ],
);

export type DocumentVersion = typeof DocumentVersion.$inferSelect;

export const File = pgTable(
  "file",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    checksum: text().notNull(),
    size: bigint({ mode: "number" }).notNull(),
    awsJobId: text("aws_job_id"),
    status: addedFileStatus().notNull(),
    contentType: text("content_type").notNull(),
    error: text(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [uniqueIndex("file_checksum_unique").on(table.checksum)],
);

export type File = typeof File.$inferSelect;

export const Subchunk = pgTable(
  "subchunk",
  {
    fileId: uuid("file_id").notNull(),
    runId: integer("run_id").notNull(),
    chunkIndex: integer("chunk_index").notNull(),
    content: text().notNull(),
    headings: text("headings").array(),
    sectionIndex: integer("section_index"),
    provenance:
      jsonb().$type<{ page: number; bounding_box: number[] | null }[]>(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.fileId, table.runId, table.chunkIndex] }),
    foreignKey({
      columns: [table.fileId],
      foreignColumns: [File.id],
      name: "subchunk_file_id_fkey",
    }).onDelete("cascade"),
  ],
);

export type Subchunk = typeof Subchunk.$inferSelect;

export const messageSubchunk = pgTable(
  "message_subchunk",
  {
    projectMessageId: uuid("project_message_id").notNull(),
    documentVersionId: uuid("document_version_id").notNull(),
    fileId: uuid("file_id").notNull(),
    runId: integer("run_id").notNull(),
    chunkIndex: integer("chunk_index").notNull(),
    distance: doublePrecision().notNull(),
    relevanceScore: doublePrecision("relevance_score").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.projectMessageId],
      foreignColumns: [projectChatMessage.id],
      name: "message_subchunk_project_message_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.fileId, table.runId, table.chunkIndex],
      foreignColumns: [Subchunk.fileId, Subchunk.runId, Subchunk.chunkIndex],
      name: "message_subchunk_subchunk_fkey",
    }),
    foreignKey({
      columns: [table.documentVersionId],
      foreignColumns: [DocumentVersion.id],
      name: "message_subchunk_document_version_id_fkey",
    }),
    index("idx_message_subchunk_message_id").on(table.projectMessageId),
  ],
);

export type MessageSubchunk = typeof messageSubchunk.$inferSelect;

export const messageDocumentVersion = pgTable(
  "message_document_version",
  {
    projectMessageId: uuid("project_message_id").notNull(),
    documentVersionId: uuid("document_version_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.projectMessageId],
      foreignColumns: [projectChatMessage.id],
      name: "message_document_version_message_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.documentVersionId],
      foreignColumns: [DocumentVersion.id],
      name: "message_document_version_doc_version_id_fkey",
    }),
    index("idx_message_document_version_message_id").on(table.projectMessageId),
  ],
);

export type MessageDocumentVersion = typeof messageDocumentVersion.$inferSelect;

// Event analysis (synthesis) — normalized structure mirroring project chat RAG
export const eventAnalysisQueryKind = pgEnum("event_analysis_query_kind", [
  "per_query",
  "next_steps",
]);

export const eventDocumentVersion = pgTable(
  "event_document_version",
  {
    eventId: uuid("event_id").notNull(),
    documentVersionId: uuid("document_version_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.eventId],
      foreignColumns: [fieldEvent.id],
      name: "event_document_version_event_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.documentVersionId],
      foreignColumns: [DocumentVersion.id],
      name: "event_document_version_document_version_id_fkey",
    }).onDelete("cascade"),
    index("idx_event_document_version_event_id").on(table.eventId),
  ],
);

export type EventDocumentVersion = typeof eventDocumentVersion.$inferSelect;

export const eventAnalysisQuery = pgTable(
  "event_analysis_query",
  {
    id: uuid()
      .primaryKey()
      .notNull()
      .default(sql`gen_random_uuid()`),
    eventId: uuid("event_id").notNull(),
    kind: eventAnalysisQueryKind().notNull(),
    query: text("query").notNull(),
    response: text("response").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.eventId],
      foreignColumns: [fieldEvent.id],
      name: "event_analysis_query_event_id_fkey",
    }).onDelete("cascade"),
    index("idx_event_analysis_query_event_id").on(table.eventId),
  ],
);

export type EventAnalysisQuery = typeof eventAnalysisQuery.$inferSelect;

export const automationJobStatus = pgEnum("automation_job_status", [
  "queued",
  "processing",
  "completed",
  "failed",
]);

export const automationType = pgEnum("automation_type", [
  "Project Risk Automation",
  "File Finder",
  "RFI",
  "Deep Compare",
]);

export type AutomationType = (typeof automationType.enumValues)[number];

export type AutomationJobStatus =
  (typeof automationJobStatus.enumValues)[number];

export const rbsCategory = pgEnum("rbs_category", [
  "project_governance_definition",
  "bid_strategy_tender_process",
  "estimating_pricing_contingency",
  "commercial_contractual",
  "design_technical",
  "site_geotechnical",
  "permitting_regulatory",
  "procurement_supply_chain",
  "partners_joint_venture",
  "construction_execution_methods",
  "resources",
  "schedule_logistics",
  "cost_financial",
  "health_safety_security",
  "quality_performance",
  "external_events_force_majeure",
  "stakeholder_political",
  "it_cyber",
  "esg_sustainability",
  "closeout_warranty",
]);

export type RbsCategory = (typeof rbsCategory.enumValues)[number];

export const automation = pgTable(
  "automation",
  {
    id: uuid()
      .primaryKey()
      .notNull()
      .default(sql`gen_random_uuid()`),
    orgId: uuid("org_id").notNull(),

    title: text().notNull(),
    description: text().notNull().default(""),
    type: automationType("type").notNull(),
    rbsCategory: rbsCategory("rbs_category"),
    isAdvanced: boolean("is_advanced").notNull().default(false),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    deletedAt: timestamp("deleted_at"),

    createdBy: uuid("created_by").notNull(),
    updatedBy: uuid("updated_by").notNull(),
    deletedBy: uuid("deleted_by"),
  },
  (table) => [
    foreignKey({
      columns: [table.orgId],
      foreignColumns: [organization.id],
      name: "automation_org_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [user.id],
      name: "automation_created_by_fkey",
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [user.id],
      name: "automation_updated_by_fkey",
    }),
    foreignKey({
      columns: [table.deletedBy],
      foreignColumns: [user.id],
      name: "automation_deleted_by_fkey",
    }),
    uniqueIndex("idx_automation_org_title_active")
      .on(table.orgId, table.title)
      .where(isNull(table.deletedAt)),
    index("idx_automation_org_id").on(table.orgId),
    index("idx_automation_title_trgm").using(
      "gin",
      sql`${table.title} gin_trgm_ops`,
    ),
  ],
);

export type Automation = typeof automation.$inferSelect;

export const automationJob = pgTable(
  "automation_job",
  {
    id: uuid()
      .primaryKey()
      .notNull()
      .default(sql`gen_random_uuid()`),

    orgId: uuid("org_id").notNull(),
    projectId: uuid("project_id").notNull(),

    automationId: uuid("automation_id").notNull(),
    awsBatchJobId: text("aws_batch_job_id"),

    status: automationJobStatus("status").notNull().default("queued"),

    language: text().notNull(),
    selectedFiles: uuid("selected_files").array().notNull(),
    nbQueries: integer("nb_queries").notNull(),
    nbDocuments: integer("nb_documents").notNull(),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    ranBy: uuid("ran_by").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.orgId],
      foreignColumns: [organization.id],
      name: "automation_job_org_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.projectId],
      foreignColumns: [project.id],
      name: "automation_job_project_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.automationId],
      foreignColumns: [automation.id],
      name: "automation_job_automation_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.ranBy],
      foreignColumns: [user.id],
      name: "automation_job_ran_by_fkey",
    }),
    uniqueIndex("idx_automation_job_aws_batch_job_id").on(table.awsBatchJobId),
    index("idx_automation_job_org_project").on(table.orgId, table.projectId),
    index("idx_automation_job_automation_id").on(table.automationId),
  ],
);

export type AutomationJob = typeof automationJob.$inferSelect;

// ─── Risk Register ────────────────────────────────────────────────────────────

export const riskRegisterItemType = pgEnum("risk_register_item_type", [
  "Ri",
  "Op",
]);

export const riskPhase = pgEnum("risk_phase", [
  "DESIGN",
  "PRE_CONSTRUCTION",
  "CONSTRUCTION",
  "CLOSEOUT",
]);

export const riskStatus = pgEnum("risk_status", [
  "OPEN",
  "NEGOTIATION",
  "REVIEW",
  "IN_PROGRESS",
  "PAUSED",
  "COMPLETED",
]);

export const riskResponsibleParty = pgEnum("risk_responsible_party", [
  "INTERNAL",
  "EXTERNAL",
  "SUBCONTRACTOR",
]);

// Single enum covering both Risk and Opportunity strategies.
// Zod enforces which values are valid per type (see risk-item-schema.ts).
export const riskResponseStrategy = pgEnum("risk_response_strategy", [
  "AVOID",
  "MITIGATE",
  "TRANSFER",
  "ACCEPT",
  "EXPLOIT",
  "ENHANCE",
  "SHARE",
]);

// Tracks the highest riskNumber assigned per project.
// On each insert: UPDATE ... SET last_number = last_number + 1 RETURNING last_number.
// The returned value is used as the new risk's riskNumber.
export const projectRiskCounter = pgTable(
  "project_risk_counter",
  {
    projectId: uuid("project_id").primaryKey().notNull(),
    lastNumber: integer("last_number").notNull().default(0),
  },
  (table) => [
    foreignKey({
      columns: [table.projectId],
      foreignColumns: [project.id],
      name: "project_risk_counter_project_id_fkey",
    }).onDelete("cascade"),
  ],
);

export const risk = pgTable(
  "risk",
  {
    riskNumber: integer("risk_number").notNull(),

    // ── Primary Details ────────────────────────────────────────────────────
    title: text().notNull(),
    type: riskRegisterItemType().notNull(),

    // ── Details ───────────────────────────────────────────────────────────
    description: text(),
    discipline: text(),
    rbsCategory: rbsCategory("rbs_category"),
    rbsSubtype: text("rbs_subtype"),
    tags: text("tags").array(),
    phase: riskPhase(),
    assignedTo: text("assigned_to").array(),
    status: riskStatus().notNull().default("OPEN"),
    dateIdentified: timestamp("date_identified"),
    lastReviewed: timestamp("last_reviewed"),
    cause: text(),
    event: text(),
    affect: text(),
    earlyWarning: text("early_warning"),

    // ── Allocation Details ─────────────────────────────────────────────────
    reviewer: text("reviewer").array(),
    approver: text("approver").array(),
    responsibleParty: riskResponsibleParty("responsible_party"),
    allocationPercentage: doublePrecision("allocation_percentage"),

    // ── Score Details ──────────────────────────────────────────────────────
    // Computed (not stored): inherentProbBand = floor(inherentProbability / 20) + 1
    // Computed (not stored): inherentRiskScore = inherentSeverity × inherentProbBand
    inherentProbability: doublePrecision("inherent_probability"),
    inherentSeverity: integer("inherent_severity"),

    // ── Cost Details ───────────────────────────────────────────────────────
    // Computed (not stored): predictedCost = inherentCost × (inherentProbability / 100)
    // Computed (not stored): residualCost  = inherentCost × (residualProbability / 100)
    currency: currencyType(),
    inherentCost: bigint("inherent_cost", { mode: "number" }),
    residualProbability: doublePrecision("residual_probability"),
    allocatedContingency: bigint("allocated_contingency", { mode: "number" }),

    // ── Treatment Details ──────────────────────────────────────────────────
    // Computed (not stored): residualProbBand   = floor(residualProbability / 20) + 1
    // Computed (not stored): residualRiskScore  = residualSeverity × residualProbBand
    mitigationSuggestions: text("mitigation_suggestions"),
    responseStrategy: riskResponseStrategy("response_strategy"),
    residualSeverity: integer("residual_severity"),

    // ── Schedule Details ───────────────────────────────────────────────────
    linkedActivityId: text("linked_activity_id"),
    timeImpact: text("time_impact"),
    criticalPath: text("critical_path"),

    // ── System Fields ──────────────────────────────────────────────────────
    orgId: uuid("org_id").notNull(),
    projectId: uuid("project_id").notNull(),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    deletedAt: timestamp("deleted_at"),
  },
  (table) => [
    // Composite primary key: a risk is identified by its org, project, and the
    // per-project sequential riskNumber (from project_risk_counter). This also
    // enforces that riskNumber is unique per project across all rows, including
    // soft-deleted, so deleted risk numbers are never reused.
    primaryKey({
      columns: [table.orgId, table.projectId, table.riskNumber],
      name: "risk_pkey",
    }),
    foreignKey({
      columns: [table.projectId],
      foreignColumns: [project.id],
      name: "risk_project_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.orgId],
      foreignColumns: [organization.id],
      name: "risk_org_id_fkey",
    }),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [user.id],
      name: "risk_created_by_fkey",
    }),
  ],
);

export type Risk = typeof risk.$inferSelect;
