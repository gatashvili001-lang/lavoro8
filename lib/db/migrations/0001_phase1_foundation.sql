-- Phase 1 Additive Migration for lavoro8.com
-- Safe & non-destructive: ONLY CREATE TABLE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS, CREATE INDEX IF NOT EXISTS.
-- DO NOT run against production without a verified pg_dump backup first.

CREATE TABLE IF NOT EXISTS "companies" (
  "id" serial PRIMARY KEY NOT NULL,
  "owner_user_id" text NOT NULL,
  "name" text NOT NULL,
  "website" text,
  "vat_id" text,
  "country" text,
  "city" text,
  "description" text,
  "verification_status" text DEFAULT 'unverified' NOT NULL,
  "verification_doc_key" text,
  "verified_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "user_profiles" (
  "user_id" text PRIMARY KEY NOT NULL,
  "role" text DEFAULT 'candidate' NOT NULL,
  "full_name" text,
  "phone" text,
  "preferred_countries" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "preferred_categories" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "experience_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "default_cv_key" text,
  "locale" text DEFAULT 'it' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "company_id" integer REFERENCES "companies"("id") ON DELETE SET NULL;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "source" text DEFAULT 'imported' NOT NULL;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'active' NOT NULL;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "expires_at" timestamp;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "experience_level" text;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "work_mode" text;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "accommodation_provided" boolean DEFAULT false NOT NULL;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "open_to_foreign_workers" boolean DEFAULT true NOT NULL;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "risk_score" integer DEFAULT 0 NOT NULL;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "flag_reason" text;

ALTER TABLE "job_alerts" ADD COLUMN IF NOT EXISTS "unsubscribe_token" text;
ALTER TABLE "job_alerts" ADD COLUMN IF NOT EXISTS "locale" text DEFAULT 'it' NOT NULL;
ALTER TABLE "job_alerts" ADD COLUMN IF NOT EXISTS "work_mode" text;
ALTER TABLE "job_alerts" ADD COLUMN IF NOT EXISTS "accommodation_provided" boolean;
ALTER TABLE "job_alerts" ADD COLUMN IF NOT EXISTS "open_to_foreign_workers" boolean;
ALTER TABLE "job_alerts" ADD COLUMN IF NOT EXISTS "active" boolean DEFAULT true NOT NULL;

CREATE TABLE IF NOT EXISTS "application_events" (
  "id" serial PRIMARY KEY NOT NULL,
  "application_id" integer NOT NULL REFERENCES "applications"("id") ON DELETE CASCADE,
  "from_status" text,
  "to_status" text NOT NULL,
  "actor_user_id" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "saved_jobs" (
  "user_id" text NOT NULL,
  "job_id" integer NOT NULL REFERENCES "jobs"("id") ON DELETE CASCADE,
  "created_at" timestamp DEFAULT now() NOT NULL,
  PRIMARY KEY ("user_id", "job_id")
);

CREATE TABLE IF NOT EXISTS "job_reports" (
  "id" serial PRIMARY KEY NOT NULL,
  "job_id" integer NOT NULL REFERENCES "jobs"("id") ON DELETE CASCADE,
  "reporter_user_id" text,
  "reason" text NOT NULL,
  "details" text,
  "ip_hash" text,
  "status" text DEFAULT 'open' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" serial PRIMARY KEY NOT NULL,
  "actor_user_id" text,
  "action" text NOT NULL,
  "entity_type" text NOT NULL,
  "entity_id" text,
  "metadata_json" jsonb,
  "created_at" timestamp DEFAULT now() NOT NULL
);

-- Indexes for fast job search & moderation
CREATE INDEX IF NOT EXISTS "idx_companies_owner" ON "companies" ("owner_user_id");
CREATE INDEX IF NOT EXISTS "idx_companies_verification" ON "companies" ("verification_status");
CREATE INDEX IF NOT EXISTS "idx_jobs_country_status" ON "jobs" ("country", "status");
CREATE INDEX IF NOT EXISTS "idx_jobs_category_status" ON "jobs" ("category", "status");
CREATE INDEX IF NOT EXISTS "idx_jobs_city" ON "jobs" ("city");
CREATE INDEX IF NOT EXISTS "idx_jobs_expires_at" ON "jobs" ("expires_at");
CREATE INDEX IF NOT EXISTS "idx_jobs_source" ON "jobs" ("source");
CREATE INDEX IF NOT EXISTS "idx_application_events_app" ON "application_events" ("application_id");
CREATE INDEX IF NOT EXISTS "idx_job_reports_job" ON "job_reports" ("job_id");
CREATE INDEX IF NOT EXISTS "idx_job_reports_status" ON "job_reports" ("status");
CREATE INDEX IF NOT EXISTS "idx_audit_logs_actor" ON "audit_logs" ("actor_user_id");
CREATE INDEX IF NOT EXISTS "idx_audit_logs_entity" ON "audit_logs" ("entity_type", "entity_id");
