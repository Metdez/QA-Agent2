import { relations } from "drizzle-orm/relations";
import {
  chatSession,
  Document,
  DocumentVersion,
  eventAnalysisQuery,
  fieldEvent,
  File,
  messageDocumentVersion,
  messageSubchunk,
  organization,
  project,
  projectChatMessage,
  Subchunk,
  user,
} from "./schema";

export const organizationRelations = relations(organization, ({ many }) => ({
  projects: many(project),
}));

export const projectRelations = relations(project, ({ many, one }) => ({
  fieldEvents: many(fieldEvent),
  chatSessions: many(chatSession),
  organization: one(organization, {
    fields: [project.orgId],
    references: [organization.id],
  }),
}));

export const sessionRelations = relations(chatSession, ({ many }) => ({
  projectChatMessages: many(projectChatMessage),
}));

export const projectChatMessageRelations = relations(
  projectChatMessage,
  ({ one, many }) => ({
    chatSession: one(chatSession, {
      fields: [projectChatMessage.chatSessionId],
      references: [chatSession.id],
    }),
    messageSubchunks: many(messageSubchunk),
    messageDocumentVersions: many(messageDocumentVersion),
  }),
);

export const chatSessionRelations = relations(chatSession, ({ many }) => ({
  projectChatMessages: many(projectChatMessage),
}));

export const fieldEventRelations = relations(fieldEvent, ({ one, many }) => ({
  user: one(user, {
    fields: [fieldEvent.userId],
    references: [user.id],
  }),
  project: one(project, {
    fields: [fieldEvent.projectId],
    references: [project.id],
  }),
  eventAnalysisQueries: many(eventAnalysisQuery),
}));

export const fileRelations = relations(File, ({ many }) => ({
  documentVersions: many(DocumentVersion),
  subchunks: many(Subchunk),
}));

export const documentVersionRelations = relations(
  DocumentVersion,
  ({ one, many }) => ({
    file: one(File, {
      fields: [DocumentVersion.fileId],
      references: [File.id],
    }),
    document: one(Document, {
      fields: [DocumentVersion.documentId],
      references: [Document.id],
    }),
    messageSubchunks: many(messageSubchunk),
    messageDocumentVersions: many(messageDocumentVersion),
  }),
);

export const documentRelations = relations(Document, ({ many, one }) => ({
  versions: many(DocumentVersion),
  currentVersion: one(DocumentVersion, {
    fields: [Document.currentVersionId],
    references: [DocumentVersion.id],
  }),
}));

export const subchunkRelations = relations(Subchunk, ({ one, many }) => ({
  file: one(File, {
    fields: [Subchunk.fileId],
    references: [File.id],
  }),
  messageSubchunks: many(messageSubchunk),
}));

export const messageSubchunkRelations = relations(
  messageSubchunk,
  ({ one }) => ({
    projectChatMessage: one(projectChatMessage, {
      fields: [messageSubchunk.projectMessageId],
      references: [projectChatMessage.id],
    }),
    subchunk: one(Subchunk, {
      fields: [
        messageSubchunk.fileId,
        messageSubchunk.runId,
        messageSubchunk.chunkIndex,
      ],
      references: [Subchunk.fileId, Subchunk.runId, Subchunk.chunkIndex],
    }),
    documentVersion: one(DocumentVersion, {
      fields: [messageSubchunk.documentVersionId],
      references: [DocumentVersion.id],
    }),
  }),
);

export const messageDocumentVersionRelations = relations(
  messageDocumentVersion,
  ({ one }) => ({
    projectChatMessage: one(projectChatMessage, {
      fields: [messageDocumentVersion.projectMessageId],
      references: [projectChatMessage.id],
    }),
    documentVersion: one(DocumentVersion, {
      fields: [messageDocumentVersion.documentVersionId],
      references: [DocumentVersion.id],
    }),
  }),
);

export const eventAnalysisQueryRelations = relations(
  eventAnalysisQuery,
  ({ one }) => ({
    fieldEvent: one(fieldEvent, {
      fields: [eventAnalysisQuery.eventId],
      references: [fieldEvent.id],
    }),
  }),
);
