import crypto from "node:crypto";
import { Router } from "express";
import { db, jobAlertsTable, jobsTable } from "@workspace/db";
import { eq, and, gt, sql } from "drizzle-orm";
import { sendEmail, renderEmailLayout } from "../lib/email";

const router = Router();

export function generateUnsubscribeToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Scanner-safe GET confirmation page (does not mutate state on prefetch)
router.get("/job-alerts/unsubscribe", (req, res) => {
  const token = typeof req.query.token === "string" ? req.query.token.trim() : "";
  if (!token || !/^[a-f0-9]{16,128}$/i.test(token)) {
    res.status(400).send("Invalid unsubscribe token.");
    return;
  }
  res
    .type("html")
    .send(`<!DOCTYPE html><html><body style="font-family:Inter,Arial,sans-serif;max-width:460px;margin:60px auto;padding:24px;text-align:center;">
      <h2>Unsubscribe from lavoro8.com job alerts</h2>
      <p>Click below to confirm you want to stop receiving job alert emails.</p>
      <form method="POST" action="/api/job-alerts/unsubscribe">
        <input type="hidden" name="token" value="${token}" />
        <button type="submit" style="background:#1d4ed8;color:#fff;border:0;padding:12px 24px;border-radius:8px;font-weight:600;cursor:pointer;">Confirm Unsubscribe</button>
      </form>
    </body></html>`);
});

// Mutating POST unsubscribe endpoint
router.post("/job-alerts/unsubscribe", async (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  if (!token) {
    res.status(400).json({ error: "Missing unsubscribe token" });
    return;
  }

  const [updated] = await db
    .update(jobAlertsTable)
    .set({ active: false })
    .where(eq(jobAlertsTable.unsubscribeToken, token))
    .returning({ id: jobAlertsTable.id });

  if (!updated) {
    res.status(404).json({ error: "Subscription not found" });
    return;
  }

  res.json({ unsubscribed: true });
});

// Internal cron endpoint protected by server-only CRON_SECRET (timing-safe compare)
router.post("/internal/job-alerts/dispatch", async (req, res) => {
  const expected = process.env.CRON_SECRET ?? "";
  const provided = String(req.headers["x-cron-secret"] ?? "");
  if (!expected || !provided || !timingSafeMatch(provided, expected)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const alerts = await db
    .select()
    .from(jobAlertsTable)
    .where(eq(jobAlertsTable.active, true));

  const appUrl = (process.env.APP_URL || "https://lavoro8.com").replace(/\/$/, "");
  let sent = 0;
  let skipped = 0;

  for (const alert of alerts) {
    const since = alert.lastSentAt ?? new Date(Date.now() - 24 * 60 * 60 * 1000);
    const conds = [eq(jobsTable.status, "active"), gt(jobsTable.createdAt, since)];
    if (alert.country) conds.push(eq(jobsTable.country, alert.country));
    if (alert.category) conds.push(eq(jobsTable.category, alert.category));
    if (alert.workMode) conds.push(eq(jobsTable.workMode, alert.workMode));

    const matchingJobs = await db
      .select({ id: jobsTable.id, title: jobsTable.title, city: jobsTable.city })
      .from(jobsTable)
      .where(and(...conds))
      .orderBy(sql`${jobsTable.createdAt} desc`)
      .limit(5);

    if (matchingJobs.length === 0) {
      skipped++;
      continue;
    }

    const token = alert.unsubscribeToken || generateUnsubscribeToken();
    if (!alert.unsubscribeToken) {
      await db
        .update(jobAlertsTable)
        .set({ unsubscribeToken: token })
        .where(eq(jobAlertsTable.id, alert.id));
    }

    const unsubscribeUrl = `${appUrl}/api/job-alerts/unsubscribe?token=${encodeURIComponent(token)}`;
    const listText = matchingJobs.map((j) => `${j.title} (${j.city})`).join(", ");
    const result = await sendEmail({
      to: alert.email,
      subject: `${matchingJobs.length} new job(s) on lavoro8.com`,
      html: renderEmailLayout({
        locale: alert.locale,
        heading: `${matchingJobs.length} new job matches`,
        bodyText: listText,
        ctaLabel: "Browse jobs",
        ctaUrl: `${appUrl}/jobs`,
        unsubscribeUrl,
      }),
      text: `${matchingJobs.length} new jobs: ${listText}\nBrowse: ${appUrl}/jobs\nUnsubscribe: ${unsubscribeUrl}`,
      headers: { "List-Unsubscribe": `<${unsubscribeUrl}>` },
    });

    if (result.ok) {
      sent++;
      await db
        .update(jobAlertsTable)
        .set({ lastSentAt: new Date() })
        .where(eq(jobAlertsTable.id, alert.id));
    } else {
      skipped++;
    }
  }

  res.json({ totalAlerts: alerts.length, sent, skipped });
});

export default router;
