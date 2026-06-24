ALTER TABLE "project_chat_message" ALTER COLUMN "model" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."chat_ai_model";--> statement-breakpoint
CREATE TYPE "public"."chat_ai_model" AS ENUM('sonnet', 'haiku');--> statement-breakpoint
ALTER TABLE "project_chat_message" ALTER COLUMN "model" SET DATA TYPE "public"."chat_ai_model" USING "model"::"public"."chat_ai_model";--> statement-breakpoint
ALTER TABLE "user" ALTER COLUMN "accepted_eula" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "eula_accepted_at" timestamp;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "eula_accepted_locale" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "last_active_at" timestamp DEFAULT now() NOT NULL;