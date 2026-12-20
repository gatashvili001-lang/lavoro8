-- Phase 3 Additive Migration for lavoro8.com
-- Safe & non-destructive: ONLY ADD COLUMN IF NOT EXISTS and CREATE INDEX IF NOT EXISTS.

ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "cv_key" text;
ALTER TABLE "job_alerts" ADD COLUMN IF NOT EXISTS "last_sent_at" timestamp;

CREATE INDEX IF NOT EXISTS "idx_jobs_active_created" ON "jobs" ("status", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_jobs_work_mode" ON "jobs" ("work_mode");
CREATE INDEX IF NOT EXISTS "idx_jobs_salary" ON "jobs" ("salary_min", "salary_max");
CREATE INDEX IF NOT EXISTS "idx_job_alerts_token" ON "job_alerts" ("unsubscribe_token");
CREATE INDEX IF NOT EXISTS "idx_job_alerts_active" ON "job_alerts" ("active");
