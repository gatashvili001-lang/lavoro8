import { Router } from "express";
import {
  db,
  jobsTable,
  userProfilesTable,
  companiesTable,
  applicationsTable,
  jobReportsTable,
  jobAlertsTable,
  auditLogsTable,
} from "@workspace/db";
import { eq, sql, and } from "drizzle-orm";
import { requireAdmin, type AuthenticatedRequest } from "../middlewares/auth";
import { getSignedDownloadUrl, getS3Config } from "../lib/s3Storage";

const router = Router();
router.use("/admin", requireAdmin);

async function logAdminAction(
  actorUserId: string,
  action: string,
  entityType: string,
  entityId: string | number,
  metadataJson?: Record<string, unknown>,
) {
  await db.insert(auditLogsTable).values({
    actorUserId,
    action,
    entityType,
    entityId: String(entityId),
    metadataJson: metadataJson ?? null,
  });
}

// ─── Real PostgreSQL Analytics ───────────────────────────────────────────────
router.get("/admin/analytics", async (_req, res) => {
  const [jobsByStatus, usersByRole, companiesByStatus, appsByStatus, openReports, activeAlerts, topCountries] =
    await Promise.all([
      db.select({ status: jobsTable.status, count: sql<number>`count(*)::int` }).from(jobsTable).groupBy(jobsTable.status),
      db.select({ role: userProfilesTable.role, count: sql<number>`count(*)::int` }).from(userProfilesTable).groupBy(userProfilesTable.role),
      db.select({ status: companiesTable.verificationStatus, count: sql<number>`count(*)::int` }).from(companiesTable).groupBy(companiesTable.verificationStatus),
      db.select({ status: applicationsTable.status, count: sql<number>`count(*)::int` }).from(applicationsTable).groupBy(applicationsTable.status),
      db.select({ count: sql<number>`count(*)::int` }).from(jobReportsTable).where(eq(jobReportsTable.status, "open")),
      db.select({ count: sql<number>`count(*)::int` }).from(jobAlertsTable).where(eq(jobAlertsTable.active, true)),
      db.select({ country: jobsTable.country, count: sql<number>`count(*)::int` }).from(jobsTable).where(eq(jobsTable.status, "active")).groupBy(jobsTable.country).orderBy(sql`count(*) desc`).limit(10),
    ]);

  res.json({
    jobsByStatus,
    usersByRole,
    companiesByStatus,
    applicationsByStatus: appsByStatus,
    openReports: openReports[0]?.count ?? 0,
    activeAlerts: activeAlerts[0]?.count ?? 0,
    topCountries,
  });
});

// ─── Users & Role Management ─────────────────────────────────────────────────
router.get("/admin/users", async (_req, res) => {
  const users = await db
    .select()
    .from(userProfilesTable)
    .orderBy(sql`${userProfilesTable.createdAt} desc`)
    .limit(200);
  res.json(users);
});

router.patch("/admin/users/:userId/role", async (req: AuthenticatedRequest, res) => {
  const targetUserId = String(req.params.userId ?? "");
  const nextRole = req.body?.role;
  if (!["candidate", "employer", "admin"].includes(nextRole)) {
    res.status(400).json({ error: "Invalid role" });
    return;
  }

  if (targetUserId === req.authUserId && nextRole !== "admin") {
    res.status(400).json({ error: "You cannot remove your own admin role" });
    return;
  }

  if (nextRole !== "admin") {
    const [admins] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(userProfilesTable)
      .where(eq(userProfilesTable.role, "admin"));
    const [target] = await db
      .select()
      .from(userProfilesTable)
      .where(eq(userProfilesTable.userId, targetUserId));
    if (target?.role === "admin" && (admins?.count ?? 0) <= 1) {
      res.status(400).json({ error: "Cannot leave zero admins in the system" });
      return;
    }
  }

  const [updated] = await db
    .update(userProfilesTable)
    .set({ role: nextRole, updatedAt: new Date() })
    .where(eq(userProfilesTable.userId, targetUserId))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  await logAdminAction(req.authUserId!, "user.role.updated", "user_profile", targetUserId, { role: nextRole });
  res.json(updated);
});

// ─── Companies & Verification ────────────────────────────────────────────────
router.get("/admin/companies", async (_req, res) => {
  const companies = await db
    .select()
    .from(companiesTable)
    .orderBy(sql`${companiesTable.createdAt} desc`)
    .limit(200);
  res.json(companies);
});

router.get("/admin/companies/:id/verification-doc-url", async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid company ID" });
    return;
  }
  const [company] = await db
    .select()
    .from(companiesTable)
    .where(eq(companiesTable.id, id));

  if (!company || !company.verificationDocKey) {
    res.status(404).json({ error: "Verification document not found" });
    return;
  }
  if (!getS3Config()) {
    res.status(503).json({ error: "Private object storage is not configured" });
    return;
  }

  const url = getSignedDownloadUrl(company.verificationDocKey, 300);
  await logAdminAction(req.authUserId!, "company.verification_doc.viewed", "company", id);
  res.json({ url, expiresInSeconds: 300 });
});

router.patch("/admin/companies/:id/verification", async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status;
  if (!id || !["verified", "rejected", "unverified"].includes(status)) {
    res.status(400).json({ error: "Invalid company ID or verification status" });
    return;
  }

  const [updated] = await db
    .update(companiesTable)
    .set({
      verificationStatus: status,
      verifiedAt: status === "verified" ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(companiesTable.id, id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Company not found" });
    return;
  }

  await logAdminAction(req.authUserId!, "company.verification.updated", "company", id, { status });
  res.json(updated);
});

// ─── Jobs & Moderation Queue ─────────────────────────────────────────────────
router.get("/admin/jobs", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "all";
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));

  const whereClause = status !== "all" ? eq(jobsTable.status, status) : undefined;
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobsTable)
    .where(whereClause);
  const items = await db
    .select()
    .from(jobsTable)
    .where(whereClause)
    .orderBy(sql`${jobsTable.riskScore} desc, ${jobsTable.createdAt} desc`)
    .limit(limit)
    .offset((page - 1) * limit);

  res.json({
    items: items.map((j) => ({ ...j, createdAt: j.createdAt.toISOString() })),
    total: countRow?.count ?? 0,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil((countRow?.count ?? 0) / limit)),
  });
});

router.patch("/admin/jobs/:id", async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status;
  if (!id || !["active", "paused", "expired", "flagged", "removed"].includes(status)) {
    res.status(400).json({ error: "Invalid job ID or status" });
    return;
  }

  const [updated] = await db
    .update(jobsTable)
    .set({ status, isActive: status === "active" })
    .where(eq(jobsTable.id, id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  await logAdminAction(req.authUserId!, "job.status.updated", "job", id, { status });
  res.json({ ...updated, createdAt: updated.createdAt.toISOString() });
});

// ─── Reports Queue ───────────────────────────────────────────────────────────
router.get("/admin/reports", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "all";
  const whereClause = status !== "all" ? eq(jobReportsTable.status, status) : undefined;
  const rows = await db
    .select()
    .from(jobReportsTable)
    .where(whereClause)
    .orderBy(sql`${jobReportsTable.createdAt} desc`)
    .limit(200);
  res.json(rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })));
});

router.patch("/admin/reports/:id", async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status;
  const removeJob = Boolean(req.body?.removeJob);
  if (!id || !["open", "reviewed", "dismissed", "removed"].includes(status)) {
    res.status(400).json({ error: "Invalid report ID or status" });
    return;
  }

  const [updated] = await db
    .update(jobReportsTable)
    .set({ status })
    .where(eq(jobReportsTable.id, id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Report not found" });
    return;
  }

  if (removeJob) {
    await db
      .update(jobsTable)
      .set({ status: "removed", isActive: false })
      .where(and(eq(jobsTable.id, updated.jobId)));
  }

  await logAdminAction(req.authUserId!, "report.updated", "job_report", id, { status, removeJob });
  res.json({ ...updated, createdAt: updated.createdAt.toISOString() });
});

// ─── Audit Logs ──────────────────────────────────────────────────────────────
router.get("/admin/audit-logs", async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
  const items = await db
    .select()
    .from(auditLogsTable)
    .orderBy(sql`${auditLogsTable.createdAt} desc`)
    .limit(limit)
    .offset((page - 1) * limit);

  res.json({ items, page, limit });
});

export default router;
