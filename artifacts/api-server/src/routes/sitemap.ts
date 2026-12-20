import { Router } from "express";
import { db, jobsTable } from "@workspace/db";
import { eq, and, or, sql } from "drizzle-orm";

const router = Router();
const SITE_URL = (process.env.APP_URL || "https://lavoro8.com").replace(/\/$/, "");

const STATIC_PATHS = [
  "/",
  "/jobs",
  "/aziende",
  "/pricing",
  "/blog",
  "/guides",
  "/faq",
  "/about",
  "/contact",
  "/trust-safety",
  "/privacy-policy",
  "/terms",
  "/cookie-policy",
  "/refunds",
];

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Dynamic XML Sitemap containing ONLY active, non-expired public jobs
router.get("/sitemap.xml", async (_req, res) => {
  try {
    const activeJobs = await db
      .select({ id: jobsTable.id, createdAt: jobsTable.createdAt })
      .from(jobsTable)
      .where(
        and(
          eq(jobsTable.status, "active"),
          or(sql`${jobsTable.expiresAt} IS NULL`, sql`${jobsTable.expiresAt} > NOW()`)!,
        ),
      )
      .orderBy(sql`${jobsTable.createdAt} desc`)
      .limit(5000);

    const urls = [
      ...STATIC_PATHS.map(
        (p) => `  <url><loc>${escapeXml(`${SITE_URL}${p}`)}</loc><changefreq>daily</changefreq></url>`,
      ),
      ...activeJobs.map(
        (j) =>
          `  <url><loc>${escapeXml(`${SITE_URL}/jobs/${j.id}`)}</loc><lastmod>${j.createdAt.toISOString().slice(0, 10)}</lastmod><changefreq>weekly</changefreq></url>`,
      ),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`;

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300, must-revalidate");
    res.send(xml);
  } catch {
    res.status(503).send("Sitemap temporarily unavailable");
  }
});

export default router;
