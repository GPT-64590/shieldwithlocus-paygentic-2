CREATE TYPE "public"."action_kind" AS ENUM('alert', 'forensic_capture', 'breadth_search', 'scale_to_zero', 'rollback', 'restart', 'rebuild', 'autodeploy_disable', 'secret_rotation_marked', 'cancel_deploy');--> statement-breakpoint
CREATE TYPE "public"."approval_kind" AS ENUM('rebuild', 'teardown', 'secret_rotation', 'scale_back_up_risky', 'keep_paused');--> statement-breakpoint
CREATE TYPE "public"."approval_status" AS ENUM('pending', 'applied', 'expired', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."autonomy" AS ENUM('observe', 'contain', 'recover', 'paranoid');--> statement-breakpoint
CREATE TYPE "public"."incident_status" AS ENUM('open', 'contained', 'recovered', 'resolved', 'dismissed');--> statement-breakpoint
CREATE TYPE "public"."severity" AS ENUM('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'EXPOSURE');--> statement-breakpoint
CREATE TABLE "approvals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"incident_id" uuid NOT NULL,
	"kind" "approval_kind" NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "approval_status" DEFAULT 'pending' NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"acted_at" timestamp with time zone,
	"acted_by" uuid
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"incident_id" uuid,
	"service_id" uuid,
	"action_kind" "action_kind" NOT NULL,
	"actor_kind" text NOT NULL,
	"actor_id" text,
	"payload" jsonb,
	"response" jsonb,
	"status_code" integer,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"incident_id" uuid NOT NULL,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL,
	"log_ts" text NOT NULL,
	"log_stream" text NOT NULL,
	"log_line" text NOT NULL,
	"matched_ioc_id" text
);
--> statement-breakpoint
CREATE TABLE "incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"service_id" uuid NOT NULL,
	"severity" "severity" NOT NULL,
	"status" "incident_status" DEFAULT 'open' NOT NULL,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"matched_iocs" jsonb NOT NULL,
	"executive_summary" text,
	"classification" jsonb,
	"timeline" jsonb,
	"remediation" jsonb,
	"report_status" text DEFAULT 'pending' NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ioc_patterns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pattern_id" text NOT NULL,
	"category" text NOT NULL,
	"regex" text NOT NULL,
	"base_severity" "severity" NOT NULL,
	"source" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"rationale" text,
	"suggested_by_incident_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"locus_service_id" text NOT NULL,
	"locus_project_id" text NOT NULL,
	"locus_environment_id" text NOT NULL,
	"name" text NOT NULL,
	"service_url" text NOT NULL,
	"autonomy" "autonomy" DEFAULT 'observe' NOT NULL,
	"monitoring" boolean DEFAULT true NOT NULL,
	"last_event_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "webhooks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"locus_webhook_id" text NOT NULL,
	"locus_project_id" text NOT NULL,
	"secret_encrypted" text NOT NULL,
	"events" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"locus_workspace_id" text NOT NULL,
	"locus_email" text NOT NULL,
	"api_key_encrypted" text NOT NULL,
	"jwt_encrypted" text NOT NULL,
	"jwt_expires_at" timestamp with time zone NOT NULL,
	"needs_reauth" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_acted_by_users_id_fk" FOREIGN KEY ("acted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhooks" ADD CONSTRAINT "webhooks_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "audit_log_incident_action_uq" ON "audit_log" USING btree ("incident_id","action_kind");--> statement-breakpoint
CREATE INDEX "incidents_service_opened_idx" ON "incidents" USING btree ("service_id","opened_at");--> statement-breakpoint
CREATE UNIQUE INDEX "ioc_patterns_pattern_id_uq" ON "ioc_patterns" USING btree ("pattern_id");--> statement-breakpoint
CREATE UNIQUE INDEX "services_locus_service_id_uq" ON "services" USING btree ("locus_service_id");