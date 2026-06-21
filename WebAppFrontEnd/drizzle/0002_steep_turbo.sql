ALTER TYPE "public"."currency_type" ADD VALUE 'CAD';--> statement-breakpoint
ALTER TABLE "event_document_version" DROP CONSTRAINT "event_document_version_event_id_document_version_id_pk";--> statement-breakpoint
ALTER TABLE "message_document_version" DROP CONSTRAINT "message_document_version_project_message_id_document_version_id_pk";--> statement-breakpoint
ALTER TABLE "file" ALTER COLUMN "size" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "project" ALTER COLUMN "project_number" SET DATA TYPE text;