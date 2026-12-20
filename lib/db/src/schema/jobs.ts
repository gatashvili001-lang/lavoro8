import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  boolean,
  jsonb,
  primaryKey,
  index,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// ─── Companies (Employer profiles & verification) ───────────────────────────
export const companiesTable = pgTable("companies", {
  id: serial("id").primaryKey(),
  ownerUserId: text("owner_user_id").notNull(),
  name: text("name").notNull(),
  website: text("website"),
  vatId: text("vat_id"),
  country: text("country"),
  city: text("city"),
  description: text("description"),
  verificationStatus: text("verification_status").default("unverified").notNull(), // unverified | pending | verified | rejected
  verificationDocKey: text("verification_doc_key"),
  verifiedAt: timestamp("verified_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => [
  index("idx_companies_owner").on(t.ownerUserId),
  index("idx_companies_verification").on(t.verificationStatus),
]);

export type Company = typeof companiesTable.$inferSelect;

// ─── User Profiles (RBAC + Candidate/Employer preferences) ──────────────────
export const userProfilesTable = pgTable("user_profiles", {
  userId: text("user_id").primaryKey(), // Clerk user ID
  role: text("role").default("candidate").notNull(), // candidate | employer | admin
  fullName: text("full_name"),
  phone: text("phone"),
  preferredCountries: jsonb("preferred_countries").$type<string[]>().default([]).notNull(),
  preferredCategories: jsonb("preferred_categories").$type<string[]>().default([]).notNull(),
  skills: jsonb("skills").$type<string[]>().default([]).notNull(),
  experienceJson: jsonb("experience_json").$type<Record<string, unknown>[]>().default([]).notNull(),
  defaultCvKey: text("default_cv_key"),
  locale: text("locale").default("it").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type UserProfile = typeof userProfilesTable.$inferSelect;

// ─── Jobs (existing columns preserved + additive Phase 1 columns) ───────────
export const jobsTable = pgTable("jobs", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  city: text("city").notNull(),
  country: text("country").default("IT"),
  category: text("category").notNull(),
  salaryMin: integer("salary_min").notNull(),
  salaryMax: integer("salary_max").notNull(),
  description: text("description").notNull(),
  company: text("company"),
  contractType: text("contract_type"),
  userId: text("user_id"),
  email: text("email"),
  isActive: boolean("is_active").default(true).notNull(),
  featured: boolean("featured").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  // Phase 1 additive columns:
  companyId: integer("company_id").references(() => companiesTable.id, { onDelete: "set null" }),
  source: text("source").default("imported").notNull(), // manual | imported
  status: text("status").default("active").notNull(), // active | paused | expired | flagged | removed
  expiresAt: timestamp("expires_at"),
  experienceLevel: text("experience_level"),
  workMode: text("work_mode"), // onsite | remote | hybrid
  accommodationProvided: boolean("accommodation_provided").default(false).notNull(),
  openToForeignWorkers: boolean("open_to_foreign_workers").default(true).notNull(),
  riskScore: integer("risk_score").default(0).notNull(),
  flagReason: text("flag_reason"),
}, (t) => [
  index("idx_jobs_country_status").on(t.country, t.status),
  index("idx_jobs_category_status").on(t.category, t.status),
  index("idx_jobs_city").on(t.city),
  index("idx_jobs_expires_at").on(t.expiresAt),
  index("idx_jobs_source").on(t.source),
]);

export const insertJobSchema = createInsertSchema(jobsTable).omit({ id: true, createdAt: true });
export type InsertJob = z.infer<typeof insertJobSchema>;
export type Job = typeof jobsTable.$inferSelect;

// ─── Applications ────────────────────────────────────────────────────────────
export const applicationsTable = pgTable("applications", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull().references(() => jobsTable.id, { onDelete: "cascade" }),
  userId: text("user_id"),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  message: text("message"),
  cvUrl: text("cv_url"),
  cvKey: text("cv_key"),
  status: text("status").default("pending").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertApplicationSchema = createInsertSchema(applicationsTable).omit({ id: true, createdAt: true, status: true });
export type InsertApplication = z.infer<typeof insertApplicationSchema>;
export type Application = typeof applicationsTable.$inferSelect;

export const applicationMessagesTable = pgTable("application_messages", {
  id: serial("id").primaryKey(),
  applicationId: integer("application_id").notNull().references(() => applicationsTable.id, { onDelete: "cascade" }),
  senderType: text("sender_type").notNull(),
  text: text("text").notNull(),
  attachmentUrl: text("attachment_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type ApplicationMessage = typeof applicationMessagesTable.$inferSelect;

export const applicationEventsTable = pgTable("application_events", {
  id: serial("id").primaryKey(),
  applicationId: integer("application_id").notNull().references(() => applicationsTable.id, { onDelete: "cascade" }),
  fromStatus: text("from_status"),
  toStatus: text("to_status").notNull(),
  actorUserId: text("actor_user_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  index("idx_application_events_app").on(t.applicationId),
]);

export type ApplicationEvent = typeof applicationEventsTable.$inferSelect;

// ─── Saved Jobs ──────────────────────────────────────────────────────────────
export const savedJobsTable = pgTable("saved_jobs", {
  userId: text("user_id").notNull(),
  jobId: integer("job_id").notNull().references(() => jobsTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  primaryKey({ columns: [t.userId, t.jobId] }),
]);

export type SavedJob = typeof savedJobsTable.$inferSelect;

// ─── Job Reports (Anti-scam / moderation) ───────────────────────────────────
export const jobReportsTable = pgTable("job_reports", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull().references(() => jobsTable.id, { onDelete: "cascade" }),
  reporterUserId: text("reporter_user_id"),
  reason: text("reason").notNull(),
  details: text("details"),
  ipHash: text("ip_hash"),
  status: text("status").default("open").notNull(), // open | reviewed | dismissed | removed
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  index("idx_job_reports_job").on(t.jobId),
  index("idx_job_reports_status").on(t.status),
]);

export type JobReport = typeof jobReportsTable.$inferSelect;

// ─── Audit Logs ──────────────────────────────────────────────────────────────
export const auditLogsTable = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  actorUserId: text("actor_user_id"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  index("idx_audit_logs_actor").on(t.actorUserId),
  index("idx_audit_logs_entity").on(t.entityType, t.entityId),
]);

export type AuditLog = typeof auditLogsTable.$inferSelect;

// ─── Reviews ─────────────────────────────────────────────────────────────────
export const reviewsTable = pgTable("reviews", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  rating: integer("rating").notNull(),
  body: text("body").notNull(),
  approved: boolean("approved").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertReviewSchema = createInsertSchema(reviewsTable).omit({ id: true, createdAt: true, approved: true });
export type InsertReview = z.infer<typeof insertReviewSchema>;
export type Review = typeof reviewsTable.$inferSelect;

// ─── Job Alerts (existing columns preserved + additive Phase 1 columns) ──────
export const jobAlertsTable = pgTable("job_alerts", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  country: text("country"),
  category: text("category"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  // Phase 1 additive columns:
  unsubscribeToken: text("unsubscribe_token"),
  locale: text("locale").default("it").notNull(),
  workMode: text("work_mode"),
  accommodationProvided: boolean("accommodation_provided"),
  openToForeignWorkers: boolean("open_to_foreign_workers"),
  active: boolean("active").default(true).notNull(),
  lastSentAt: timestamp("last_sent_at"),
});

export const insertJobAlertSchema = createInsertSchema(jobAlertsTable).omit({ id: true, createdAt: true });
export type InsertJobAlert = z.infer<typeof insertJobAlertSchema>;
export type JobAlert = typeof jobAlertsTable.$inferSelect;

// ─── Contact Messages ────────────────────────────────────────────────────────
export const contactMessagesTable = pgTable("contact_messages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  message: text("message").notNull(),
  read: boolean("read").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertContactMessageSchema = createInsertSchema(contactMessagesTable).omit({ id: true, createdAt: true, read: true });
export type InsertContactMessage = z.infer<typeof insertContactMessageSchema>;
export type ContactMessage = typeof contactMessagesTable.$inferSelect;
