CREATE TYPE "public"."automation_type" AS ENUM('Project Risk Automation', 'File Finder', 'RFI', 'Deep Compare');--> statement-breakpoint
CREATE TYPE "public"."rbs_category" AS ENUM('project_governance_definition', 'bid_strategy_tender_process', 'estimating_pricing_contingency', 'commercial_contractual', 'design_technical', 'site_geotechnical', 'permitting_regulatory', 'procurement_supply_chain', 'partners_joint_venture', 'construction_execution_methods', 'resources', 'schedule_logistics', 'cost_financial', 'health_safety_security', 'quality_performance', 'external_events_force_majeure', 'stakeholder_political', 'it_cyber', 'esg_sustainability', 'closeout_warranty');--> statement-breakpoint
ALTER TABLE "automation" ALTER COLUMN "type" SET DATA TYPE "public"."automation_type" USING "type"::"public"."automation_type";--> statement-breakpoint
ALTER TABLE "automation" ADD COLUMN "rbs_category" "rbs_category";--> statement-breakpoint


CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "idx_automation_title_trgm" ON "automation" USING gin ("title" gin_trgm_ops);
