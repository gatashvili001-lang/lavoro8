import { Router } from "express";
import { db, companiesTable, jobsTable, applicationsTable, applicationEventsTable } from "@workspace/db";
import { eq, and, sql, inArray } from "drizzle-orm";
import { requireEmployer, type AuthenticatedRequest } from "../middlewares/auth";

const router = Router();

// Get own company profile
router.get("/employer/company", requireEmployer, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  const [company] = await db
    .select()
    .from(companiesTable)
    .where(eq(companiesTable.ownerUserId, userId))
    .limit(1);

  res.json(company ?? null);
});

// Create or update own company profile
router.put("/employer/company", requireEmployer, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  const body = req.body ?? {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 2) {
    res.status(400).json({ error: "Company name is required (min 2 characters)." });
    return;
  }

  const values = {
    name: name.slice(0, 120),
    website: typeof body.website === "string" ? body.website.trim().slice(0, 200) : null,
    vatId: typeof body.vatId === "string" ? body.vatId.trim().slice(0, 60) : null,
    country: typeof body.country === "string" ? body.country.trim().slice(0, 10) : null,
    city: typeof body.city === "string" ? body.city.trim().slice(0, 100) : null,
    description: typeof body.description === "string" ? body.description.trim().slice(0, 2000) : null,
    updatedAt: new Date(),
  };

  const [existing] = await db
    .select()
    .from(companiesTable)
    .where(eq(companiesTable.ownerUserId, userId))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(companiesTable)
      .set(values)
      .where(eq(companiesTable.id, existing.id))
      .returning();
    res.json(updated);
    return;
  }

  const [created] = await db
    .insert(companiesTable)
    .values({ ownerUserId: userId, verificationStatus: "unverified", ...values })
    .returning();
  res.status(201).json(created);
});

// Submit company verification request
router.post("/employer/company/verification-request", requireEmployer, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  const [existing] = await db
    .select()
    .from(companiesTable)
    .where(eq(companiesTable.ownerUserId, userId))
    .limit(1);

  if (!existing) {
    res.status(404).json({ error: "Create your company profile before requesting verification." });
    return;
  }

  const [updated] = await db
    .update(companiesTable)
    .set({ verificationStatus: "pending", updatedAt: new Date() })
    .where(eq(companiesTable.id, existing.id))
    .returning();

  res.json(updated);
});

// List all own jobs regardless of status
router.get("/employer/jobs", requireEmployer, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  const jobs = await db
    .select({
      id: jobsTable.id,
      title: jobsTable.title,
      company: jobsTable.company,
      city: jobsTable.city,
      country: jobsTable.country,
      category: jobsTable.category,
      contractType: jobsTable.contractType,
      status: jobsTable.status,
      isActive: jobsTable.isActive,
      createdAt: jobsTable.createdAt,
      applicationCount: sql<number>`(
        SELECT COUNT(*) FROM applications WHERE applications.job_id = ${jobsTable.id}
      )`.mapWith(Number),
    })
    .from(jobsTable)
    .where(eq(jobsTable.userId, userId))
    .orderBy(sql`${jobsTable.createdAt} desc`);

  res.json(jobs.map((j) => ({ ...j, createdAt: j.createdAt.toISOString() })));
});

// List applicants strictly for own job (with status history)
router.get("/employer/jobs/:jobId/applicants", requireEmployer, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  const jobId = Number(req.params.jobId);
  if (!jobId) {
    res.status(400).json({ error: "Invalid jobId" });
    return;
  }

  const [job] = await db
    .select()
    .from(jobsTable)
    .where(and(eq(jobsTable.id, jobId), eq(jobsTable.userId, userId)));

  if (!job && req.userRole !== "admin") {
    res.status(403).json({ error: "Forbidden: not your job listing" });
    return;
  }

  const apps = await db
    .select()
    .from(applicationsTable)
    .where(eq(applicationsTable.jobId, jobId))
    .orderBy(sql`${applicationsTable.createdAt} desc`);

  const appIds = apps.map((a) => a.id);
  const events = appIds.length > 0
    ? await db
        .select()
        .from(applicationEventsTable)
        .where(inArray(applicationEventsTable.applicationId, appIds))
        .orderBy(applicationEventsTable.createdAt)
    : [];

  res.json(
    apps.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
      events: events
        .filter((e) => e.applicationId === a.id)
        .map((e) => ({ ...e, createdAt: e.createdAt.toISOString() })),
    })),
  );
});

export default router;
