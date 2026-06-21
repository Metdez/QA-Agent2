CREATE TYPE "public"."added_file_status" AS ENUM('UPLOADING', 'INCOMPATIBLE', 'PROCESSING', 'COMPLETE', 'ERROR');--> statement-breakpoint
CREATE TYPE "public"."chat_ai_model" AS ENUM('claude', 'llama');--> statement-breakpoint
CREATE TYPE "public"."chat_session_type" AS ENUM('PROJECT');--> statement-breakpoint
CREATE TYPE "public"."currency_type" AS ENUM('USD', 'EUR');--> statement-breakpoint
CREATE TYPE "public"."event_analysis_query_kind" AS ENUM('per_query', 'next_steps');--> statement-breakpoint
CREATE TYPE "public"."feedback_type" AS ENUM('POSITIVE', 'NEGATIVE');--> statement-breakpoint
CREATE TYPE "public"."field_event_status" AS ENUM('DRAFT', 'OPEN', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."notification_category" AS ENUM('REVIEW_REQUIRED', 'STATUS_UPDATE', 'PLATFORM_UPDATE', 'TIPS');--> statement-breakpoint
CREATE TYPE "public"."notification_severity" AS ENUM('INFO', 'WARNING', 'URGENT');--> statement-breakpoint
CREATE TYPE "public"."priority" AS ENUM('LOW', 'MEDIUM', 'HIGH');--> statement-breakpoint
CREATE TABLE "document" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp,
	"created_by" uuid NOT NULL,
	"updated_by" uuid NOT NULL,
	"deleted_by" uuid,
	"current_version_id" uuid,
	"project_id" uuid,
	"autodesk_integration_id" uuid,
	"microsoft_integration_id" uuid
);
--> statement-breakpoint
CREATE TABLE "document_version" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp,
	"path" text NOT NULL,
	"file_id" uuid NOT NULL,
	"uploaded_by" uuid NOT NULL,
	"deleted_by" uuid
);
--> statement-breakpoint
CREATE TABLE "file" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"checksum" text NOT NULL,
	"size" integer NOT NULL,
	"aws_job_id" text,
	"status" "added_file_status" NOT NULL,
	"content_type" text NOT NULL,
	"error" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subchunk" (
	"file_id" uuid NOT NULL,
	"run_id" integer NOT NULL,
	"chunk_index" integer NOT NULL,
	"content" text NOT NULL,
	"headings" text[],
	"section_index" integer,
	"provenance" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "subchunk_file_id_run_id_chunk_index_pk" PRIMARY KEY("file_id","run_id","chunk_index")
);
--> statement-breakpoint
CREATE TABLE "autodesk_integration" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"acc_project_id" text NOT NULL,
	"acc_hub_id" text NOT NULL,
	"acc_project_name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "autodesk_session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token" text NOT NULL,
	"refresh_token" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "autodesk_session_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "chat_session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "chat_session_type" NOT NULL,
	"organization_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"deleted_at" timestamp,
	"is_starred" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_analysis_query" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"kind" "event_analysis_query_kind" NOT NULL,
	"query" text NOT NULL,
	"response" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_document_version" (
	"event_id" uuid NOT NULL,
	"document_version_id" uuid NOT NULL,
	CONSTRAINT "event_document_version_event_id_document_version_id_pk" PRIMARY KEY("event_id","document_version_id")
);
--> statement-breakpoint
CREATE TABLE "field_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"status" "field_event_status" DEFAULT 'OPEN' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"location" text,
	"due_date" timestamp,
	"user_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"priority" "priority" NOT NULL,
	"user_notes" text,
	"user_voice_transcript" text,
	"description" text NOT NULL,
	"title" text NOT NULL,
	"type" text,
	"matched_potential_risk" text NOT NULL,
	"enlaye_risk_classification" text NOT NULL,
	"acc_issue_type_id" text,
	"acc_issue_subtype_label" text,
	"acc_issue_subtype_id" text,
	"acc_root_cause_id" text,
	"picture_urls" text[] NOT NULL,
	"acc_root_cause_label" text,
	"acc_root_cause_category_id" text,
	"gpsLocation" "point",
	"synthesis" text
);
--> statement-breakpoint
CREATE TABLE "message_document_version" (
	"project_message_id" uuid NOT NULL,
	"document_version_id" uuid NOT NULL,
	CONSTRAINT "message_document_version_project_message_id_document_version_id_pk" PRIMARY KEY("project_message_id","document_version_id")
);
--> statement-breakpoint
CREATE TABLE "message_subchunk" (
	"project_message_id" uuid NOT NULL,
	"document_version_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	"run_id" integer NOT NULL,
	"chunk_index" integer NOT NULL,
	"distance" double precision NOT NULL,
	"relevance_score" double precision NOT NULL
);
--> statement-breakpoint
CREATE TABLE "microsoft_integration" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"site_id" text NOT NULL,
	"drive_id" text NOT NULL,
	"site_name" text NOT NULL,
	"drive_name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "microsoft_session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token" text NOT NULL,
	"refresh_token" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "microsoft_session_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "notification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"type" text NOT NULL,
	"severity" "notification_severity" DEFAULT 'INFO' NOT NULL,
	"category" "notification_category" DEFAULT 'STATUS_UPDATE' NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"link_url" text,
	"source" text,
	"meta" jsonb,
	"read_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "organization" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"is_internal" boolean DEFAULT false NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "organization_clerk_id_unique" UNIQUE("clerk_id")
);
--> statement-breakpoint
CREATE TABLE "project" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"display_name" text NOT NULL,
	"project_number" integer,
	"client_type" text,
	"address" text,
	"time_zone" text,
	"start_date" timestamp,
	"end_date" timestamp,
	"value" double precision,
	"currency" "currency_type"
);
--> statement-breakpoint
CREATE TABLE "project_chat_message" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"chat_session_id" uuid NOT NULL,
	"query" text NOT NULL,
	"response" text NOT NULL,
	"model" "chat_ai_model",
	"feedback" "feedback_type"
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"name" text,
	"email" text,
	"notification_last_seen_at" timestamp,
	"notification_muted_categories" "notification_category"[],
	"notification_min_severity" "notification_severity",
	"notification_preferences_created_at" timestamp,
	"notification_preferences_updated_at" timestamp,
	"accepted_eula" boolean DEFAULT true NOT NULL,
	CONSTRAINT "user_clerk_id_unique" UNIQUE("clerk_id")
);
--> statement-breakpoint
CREATE TABLE "user_push_subscription" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"device_id" text NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"user_agent" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_seen_at" timestamp,
	"disabled_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_autodesk_integration_id_fkey" FOREIGN KEY ("autodesk_integration_id") REFERENCES "public"."autodesk_integration"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_microsoft_integration_id_fkey" FOREIGN KEY ("microsoft_integration_id") REFERENCES "public"."microsoft_integration"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_deleted_by_fkey" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."document"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "public"."file"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_deleted_by_fkey" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subchunk" ADD CONSTRAINT "subchunk_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "public"."file"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autodesk_integration" ADD CONSTRAINT "autodesk_integration_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autodesk_session" ADD CONSTRAINT "autodesk_userId_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_session" ADD CONSTRAINT "chatSession_userId_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_session" ADD CONSTRAINT "chatSession_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_session" ADD CONSTRAINT "chatSession_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_analysis_query" ADD CONSTRAINT "event_analysis_query_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."field_event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_document_version" ADD CONSTRAINT "event_document_version_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."field_event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_document_version" ADD CONSTRAINT "event_document_version_document_version_id_fkey" FOREIGN KEY ("document_version_id") REFERENCES "public"."document_version"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_event" ADD CONSTRAINT "Event_userId_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_event" ADD CONSTRAINT "event_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_event" ADD CONSTRAINT "event_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_document_version" ADD CONSTRAINT "message_document_version_message_id_fkey" FOREIGN KEY ("project_message_id") REFERENCES "public"."project_chat_message"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_document_version" ADD CONSTRAINT "message_document_version_doc_version_id_fkey" FOREIGN KEY ("document_version_id") REFERENCES "public"."document_version"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_subchunk" ADD CONSTRAINT "message_subchunk_project_message_id_fkey" FOREIGN KEY ("project_message_id") REFERENCES "public"."project_chat_message"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_subchunk" ADD CONSTRAINT "message_subchunk_subchunk_fkey" FOREIGN KEY ("file_id","run_id","chunk_index") REFERENCES "public"."subchunk"("file_id","run_id","chunk_index") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_subchunk" ADD CONSTRAINT "message_subchunk_document_version_id_fkey" FOREIGN KEY ("document_version_id") REFERENCES "public"."document_version"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "microsoft_integration" ADD CONSTRAINT "microsoft_integration_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "microsoft_session" ADD CONSTRAINT "microsoft_userId_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_userId_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_organizationId_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_projectId_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_organization_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_chat_message" ADD CONSTRAINT "ProjectChatMessage_chatSessionId_fkey" FOREIGN KEY ("chat_session_id") REFERENCES "public"."chat_session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_push_subscription" ADD CONSTRAINT "user_push_subscription_userId_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_document_project_id" ON "document" USING btree ("project_id") WHERE "document"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "file_checksum_unique" ON "file" USING btree ("checksum");--> statement-breakpoint
CREATE UNIQUE INDEX "autodesk_integration_unique" ON "autodesk_integration" USING btree ("project_id","acc_project_id");--> statement-breakpoint
CREATE INDEX "idx_chat_session_user_id" ON "chat_session" USING btree ("user_id","project_id") WHERE "chat_session"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "idx_event_analysis_query_event_id" ON "event_analysis_query" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "idx_event_document_version_event_id" ON "event_document_version" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "idx_message_document_version_message_id" ON "message_document_version" USING btree ("project_message_id");--> statement-breakpoint
CREATE INDEX "idx_message_subchunk_message_id" ON "message_subchunk" USING btree ("project_message_id");--> statement-breakpoint
CREATE UNIQUE INDEX "microsoft_integration_project_id_microsoft_unique" ON "microsoft_integration" USING btree ("project_id","site_id","drive_id");--> statement-breakpoint
CREATE INDEX "idx_notification_user_created" ON "notification" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_notification_user_read_created" ON "notification" USING btree ("user_id","read_at","created_at");--> statement-breakpoint
CREATE INDEX "idx_notification_scope" ON "notification" USING btree ("organization_id","project_id");--> statement-breakpoint
CREATE INDEX "idx_project_chat_message_chat_session_id" ON "project_chat_message" USING btree ("chat_session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_push_sub_user_device_unique" ON "user_push_subscription" USING btree ("user_id","device_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_push_subscription_user_endpoint_unique" ON "user_push_subscription" USING btree ("user_id","endpoint");--> statement-breakpoint
CREATE INDEX "idx_user_push_subscription_userId" ON "user_push_subscription" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_user_push_subscription_active" ON "user_push_subscription" USING btree ("is_active");