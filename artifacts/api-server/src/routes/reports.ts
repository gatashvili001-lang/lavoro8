import crypto from "node:crypto";
import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db, jobsTable, jobReportsTable, auditLogsTable } from "@workspace/db";
import { eq, and, lte } from "drizzle-orm";
import { createRateLimiter } from "../middlewares/rateLimit";
import { verifyTurnstileToken } from "../lib/turnstile";

const router = Router();
const reportLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5, keyPrefix: "job-report" });

const VALID_REASONS = new Set(["scam", "spam", "misleading", "duplicate", "offensive", "expired", "other"]);

function hashIp(rawIp: string): string {
  const salt = process.env.IP_HASH_SALT || "lavoro8-default-salt";
  return crypto.createHash("sha256").update(`${salt}:${rawIp}`).digest("hex");
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Public or authenticated job report endpoint (rate-limited + Turnstile)
router.post("/jobs/:id/report", reportLimiter, async (req, res) => {
  const jobId = Number(req.params.id);
  if (!jobId) {
    res.status(400).json({ error: "Invalid job ID" });
    return;
  }

  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().toLowerCase() : "";
  if (!VALID_REASONS.has(reason)) {
    res.status(400).json({ error: "Invalid report reason" });
    return;
  }

  const rawIp = (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim()
    || req.socket.remoteAddress
    || "unknown";

  const botCheck = await verifyTurnstileToken(req.body?.turnstileToken, rawIp);
  if (!botCheck.ok) {
    const code = botCheck.reason === "anti_bot_not_configured" ? 503 : 400;
    res.status(code).json({ error: botCheck.reason ?? "anti_bot_failed" });
    return;
  }

  const [job] = await db.select({ id: jobsTable.id }).from(jobsTable).where(eq(jobsTable.id, jobId));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const auth = getAuth(req);
  const details = typeof req.body?.details === "string" ? req.body.details.trim().slice(0, 1000) : null;

  const [report] = await db
    .insert(jobReportsTable)
    .values({
      jobId,
      reporterUserId: auth?.userId ?? null,
      reason,
      details,
      ipHash: hashIp(rawIp),
      status: "open",
    })
    .returning();

  res.status(201).json({ id: report.id, status: report.status });
});

// Internal automated expired-job sweep (protected by server-only CRON_SECRET)
router.post("/internal/jobs/expire-sweep", async (req, res) => {
  const expected = process.env.CRON_SECRET ?? "";
  const provided = String(req.headers["x-cron-secret"] ?? "");
  if (!expected || !provided || !timingSafeMatch(provided, expected)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const expired = await db
    .update(jobsTable)
    .set({ status: "expired", isActive: false })
    .where(and(eq(jobsTable.status, "active"), lte(jobsTable.expiresAt, new Date())))
    .returning({ id: jobsTable.id });

  if (expired.length > 0) {
    await db.insert(auditLogsTable).values({
      actorUserId: "system:cron",
      action: "jobs.expire_sweep",
      entityType: "job",
      entityId: "batch",
      metadataJson: { count: expired.length },
    });
  }

  res.json({ expiredCount: expired.length });
});

export default router;
