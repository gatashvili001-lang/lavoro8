-- Phase 4 Additive Migration for lavoro8.com
-- Safe & non-destructive: ONLY CREATE TABLE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS, CREATE INDEX IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS "platform_countries" (
  "code" text PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "slug" text NOT NULL,
  "is_eu_target" boolean DEFAULT true NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "platform_categories" (
  "slug" text PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "platform_languages" (
  "code" text PRIMARY KEY NOT NULL,
  "label" text NOT NULL,
  "is_rtl" boolean DEFAULT false NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "ad_slots" (
  "id" serial PRIMARY KEY NOT NULL,
  "slot_key" text UNIQUE NOT NULL,
  "label" text NOT NULL,
  "placement_zone" text NOT NULL,
  "ad_slot_id" text,
  "enabled" boolean DEFAULT false NOT NULL,
  "public_only" boolean DEFAULT true NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

ALTER TABLE "companies" ADD COLUMN IF NOT EXISTS "rejection_note" text;
CREATE INDEX IF NOT EXISTS "idx_job_reports_created" ON "job_reports" ("created_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_audit_logs_created" ON "audit_logs" ("created_at" DESC);
