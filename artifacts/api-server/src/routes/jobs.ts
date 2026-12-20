import { Router } from "express";
import { db, jobsTable, companiesTable, applicationsTable, applicationEventsTable, jobAlertsTable } from "@workspace/db";
import { eq, ilike, and, or, sql } from "drizzle-orm";
import { getAuth, clerkClient } from "@clerk/express";
import {
  ListJobsQueryParams,
  CreateJobBody,
  GetJobParams,
  DeleteJobParams,
  ApplyToJobParams,
  ApplyToJobBody,
  CreateJobAlertBody,
} from "@workspace/api-zod";
import { pingIndexNow } from "../lib/indexnow";
import { expandCitySynonyms } from "../lib/city-synonyms";
import {
  requireAuth,
  requireEmployer,
  type AuthenticatedRequest,
} from "../middlewares/auth";
import { generateUnsubscribeToken } from "./alerts";
import { sendEmail, renderEmailLayout, getEmailCopy } from "../lib/email";
import { scoreJobListing } from "../lib/antiScam";

const router = Router();

router.get("/jobs/stats", async (_req, res) => {
  const [totalJobsRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobsTable);

  const [totalAppsRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(applicationsTable);

  const jobsByCategory = await db
    .select({
      category: jobsTable.category,
      count: sql<number>`count(*)::int`,
    })
    .from(jobsTable)
    .groupBy(jobsTable.category)
    .orderBy(sql`count(*) desc`);

  const topCities = await db
    .select({
      city: jobsTable.city,
      count: sql<number>`count(*)::int`,
    })
    .from(jobsTable)
    .groupBy(jobsTable.city)
    .orderBy(sql`count(*) desc`)
    .limit(5);

  res.json({
    totalJobs: totalJobsRow.count,
    totalApplications: totalAppsRow.count,
    jobsByCategory,
    topCities,
  });
});

router.get("/jobs", async (req, res) => {
  const parsed = ListJobsQueryParams.safeParse(req.query);
  const filters = parsed.success ? parsed.data : {};

  const conditions = [
    eq(jobsTable.status, "active"),
    or(sql`${jobsTable.expiresAt} IS NULL`, sql`${jobsTable.expiresAt} > NOW()`)!,
  ];
  if (filters.city) {
    const variants = expandCitySynonyms(filters.city);
    const cityConds = variants.map(v => ilike(jobsTable.city, `%${v}%`));
    conditions.push(cityConds.length > 1 ? or(...cityConds)! : cityConds[0]);
  }
  if (filters.category) conditions.push(eq(jobsTable.category, filters.category));
  if (filters.country) conditions.push(eq(jobsTable.country, filters.country));
  if (filters.search) {
    conditions.push(
      or(
        ilike(jobsTable.title, `%${filters.search}%`),
        ilike(jobsTable.description, `%${filters.search}%`),
      )!,
    );
  }
  if (typeof req.query.workMode === "string" && ["remote", "hybrid", "onsite"].includes(req.query.workMode)) {
    conditions.push(eq(jobsTable.workMode, req.query.workMode));
  }
  if (typeof req.query.experienceLevel === "string" && req.query.experienceLevel.trim()) {
    conditions.push(eq(jobsTable.experienceLevel, req.query.experienceLevel.trim()));
  }
  if (req.query.accommodationProvided === "true") {
    conditions.push(eq(jobsTable.accommodationProvided, true));
  }
  if (req.query.openToForeignWorkers === "true") {
    conditions.push(eq(jobsTable.openToForeignWorkers, true));
  }
  const rawSalaryMin = req.query.salaryMin ?? req.query.minSalary;
  if (rawSalaryMin) {
    const minSal = Number(rawSalaryMin);
    if (Number.isFinite(minSal) && minSal > 0) {
      conditions.push(sql`${jobsTable.salaryMax} >= ${Math.floor(minSal)}`);
    }
  }
  if (req.query.salaryMax) {
    const maxSal = Number(req.query.salaryMax);
    if (Number.isFinite(maxSal) && maxSal > 0) {
      conditions.push(sql`${jobsTable.salaryMin} <= ${Math.floor(maxSal)}`);
    }
  }
  if (typeof req.query.contractType === "string" && req.query.contractType.trim()) {
    conditions.push(ilike(jobsTable.contractType, `%${req.query.contractType.trim()}%`));
  }

  const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const orderSql = req.query.sort === "salary_desc"
    ? sql`salary_max desc, created_at desc`
    : sql`featured desc, created_at desc`;

  const whereClause = and(...conditions);

  if (hasPagination) {
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(jobsTable)
      .where(whereClause);
    const items = await db
      .select({
        job: jobsTable,
        companyVerificationStatus: companiesTable.verificationStatus,
      })
      .from(jobsTable)
      .leftJoin(companiesTable, eq(jobsTable.companyId, companiesTable.id))
      .where(whereClause)
      .orderBy(orderSql)
      .limit(limit)
      .offset((page - 1) * limit);

    res.json({
      items: items.map(({ job: j, companyVerificationStatus }) => ({
        ...j,
        company_verification_status: companyVerificationStatus === "verified" ? "verified" : (companyVerificationStatus ?? "unverified"),
        createdAt: j.createdAt.toISOString(),
      })),
      total: countRow.count,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(countRow.count / limit)),
    });
    return;
  }

  const jobs = await db
    .select({
      job: jobsTable,
      companyVerificationStatus: companiesTable.verificationStatus,
    })
    .from(jobsTable)
    .leftJoin(companiesTable, eq(jobsTable.companyId, companiesTable.id))
    .where(whereClause)
    .orderBy(orderSql);

  res.json(
    jobs.map(({ job: j, companyVerificationStatus }) => ({
      ...j,
      company_verification_status: companyVerificationStatus === "verified" ? "verified" : (companyVerificationStatus ?? "unverified"),
      createdAt: j.createdAt.toISOString(),
    })),
  );
});

router.post("/jobs", requireEmployer, async (req: AuthenticatedRequest, res) => {
  const parsed = CreateJobBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Dati non validi" });
  }

  const assessment = scoreJobListing({
    title: parsed.data.title,
    description: parsed.data.description,
    company: parsed.data.company,
    city: parsed.data.city,
    salaryMin: parsed.data.salaryMin,
    salaryMax: parsed.data.salaryMax,
  });

  const [job] = await db
    .insert(jobsTable)
    .values({
      ...parsed.data,
      userId: req.authUserId!,
      source: "manual",
      status: assessment.shouldFlag ? "flagged" : "active",
      isActive: !assessment.shouldFlag,
      riskScore: assessment.riskScore,
      flagReason: assessment.reasons.length > 0 ? assessment.reasons.join("; ") : null,
    })
    .returning();

  void pingIndexNow([`https://lavoro8.com/jobs/${job.id}`]);

  if (job.featured) {
    const alertConditions = [];
    if (job.country) alertConditions.push(eq(jobAlertsTable.country, job.country));
    alertConditions.push(eq(jobAlertsTable.category, job.category));
    const matchingAlerts = await db
      .select()
      .from(jobAlertsTable)
      .where(and(...alertConditions));
    if (matchingAlerts.length > 0) {
      console.log(`📣 Featured job "${job.title}" matched ${matchingAlerts.length} job alert subscriber(s) — notification queued.`);
    }
  }

  res.status(201).json({ ...job, createdAt: job.createdAt.toISOString() });
});

router.post("/job-alerts", async (req, res) => {
  const parsed = CreateJobAlertBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Dati non validi" });
  }

  const [alert] = await db
    .insert(jobAlertsTable)
    .values({
      ...parsed.data,
      unsubscribeToken: generateUnsubscribeToken(),
      locale: typeof req.body?.locale === "string" ? req.body.locale.slice(0, 10) : "it",
      workMode: typeof req.body?.workMode === "string" ? req.body.workMode.slice(0, 20) : null,
      accommodationProvided: typeof req.body?.accommodationProvided === "boolean" ? req.body.accommodationProvided : null,
      openToForeignWorkers: typeof req.body?.openToForeignWorkers === "boolean" ? req.body.openToForeignWorkers : null,
      active: true,
    })
    .returning();
  res.status(201).json({ ...alert, createdAt: alert.createdAt.toISOString() });
});

router.get("/jobs/:id", async (req, res) => {
  const parsed = GetJobParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) return res.status(400).json({ error: "ID non valido" });

  const [row] = await db
    .select({
      job: jobsTable,
      companyVerificationStatus: companiesTable.verificationStatus,
    })
    .from(jobsTable)
    .leftJoin(companiesTable, eq(jobsTable.companyId, companiesTable.id))
    .where(eq(jobsTable.id, parsed.data.id));
  if (!row) return res.status(404).json({ error: "Annuncio non trovato" });
  const job = row.job;

  if (job.status !== "active") {
    const auth = getAuth(req);
    const isOwner = Boolean(auth?.userId) && Boolean(job.userId) && job.userId === auth!.userId;
    if (!isOwner) {
      return res.status(404).json({ error: "Annuncio non trovato" });
    }
  }

  res.json({
    ...job,
    company_verification_status: row.companyVerificationStatus === "verified" ? "verified" : (row.companyVerificationStatus ?? "unverified"),
    createdAt: job.createdAt.toISOString(),
  });
});

router.patch("/jobs/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: "ID non valido" });

  const [existing] = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
  if (!existing) return res.status(404).json({ error: "Annuncio non trovato" });

  const isAdmin = req.userRole === "admin";
  if (existing.userId === null && !isAdmin) {
    return res.status(403).json({ error: "Non autorizzato a modificare questo annuncio legacy" });
  }
  const isOwner = Boolean(existing.userId) && existing.userId === req.authUserId;
  if (!isOwner && !isAdmin) {
    return res.status(403).json({ error: "Non autorizzato a modificare questo annuncio" });
  }

  // Non-admins cannot unflag or restore removed listings
  if (!isAdmin && (existing.status === "flagged" || existing.status === "removed")) {
    return res.status(403).json({ error: "Annuncio soggetto a moderazione" });
  }

  const allowedStatuses = isAdmin
    ? ["active", "paused", "expired", "flagged", "removed"]
    : ["active", "paused", "expired"];

  const patch: Record<string, unknown> = {};
  if (typeof req.body?.title === "string" && req.body.title.trim()) patch.title = req.body.title.trim();
  if (typeof req.body?.city === "string" && req.body.city.trim()) patch.city = req.body.city.trim();
  if (typeof req.body?.country === "string" && req.body.country.trim()) patch.country = req.body.country.trim();
  if (typeof req.body?.category === "string" && req.body.category.trim()) patch.category = req.body.category.trim();
  if (typeof req.body?.description === "string" && req.body.description.trim()) patch.description = req.body.description.trim();
  if (typeof req.body?.company === "string") patch.company = req.body.company.trim();
  if (typeof req.body?.contractType === "string") patch.contractType = req.body.contractType.trim();
  if (typeof req.body?.salaryMin === "number") patch.salaryMin = req.body.salaryMin;
  if (typeof req.body?.salaryMax === "number") patch.salaryMax = req.body.salaryMax;
  if (typeof req.body?.status === "string" && allowedStatuses.includes(req.body.status)) {
    patch.status = req.body.status;
    patch.isActive = req.body.status === "active";
  }

  if (Object.keys(patch).length === 0) {
    return res.status(400).json({ error: "Nessun campo valido da aggiornare" });
  }

  // Re-run anti-scam risk scoring on edits so approved jobs cannot be edited into scams
  if (!isAdmin && (patch.title || patch.description || patch.company || patch.city)) {
    const assessment = scoreJobListing({
      title: String(patch.title ?? existing.title),
      description: String(patch.description ?? existing.description),
      company: String(patch.company ?? existing.company ?? ""),
      city: String(patch.city ?? existing.city),
      salaryMin: typeof patch.salaryMin === "number" ? patch.salaryMin : existing.salaryMin,
      salaryMax: typeof patch.salaryMax === "number" ? patch.salaryMax : existing.salaryMax,
    });
    patch.riskScore = assessment.riskScore;
    patch.flagReason = assessment.reasons.length > 0 ? assessment.reasons.join("; ") : null;
    if (assessment.shouldFlag) {
      patch.status = "flagged";
      patch.isActive = false;
    }
  }

  const [updated] = await db
    .update(jobsTable)
    .set(patch)
    .where(eq(jobsTable.id, id))
    .returning();

  res.json({ ...updated, createdAt: updated.createdAt.toISOString() });
});

router.delete("/jobs/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = DeleteJobParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) return res.status(400).json({ error: "ID non valido" });

  const [existing] = await db.select().from(jobsTable).where(eq(jobsTable.id, parsed.data.id));
  if (!existing) return res.status(404).json({ error: "Annuncio non trovato" });

  const isOwner = Boolean(existing.userId) && existing.userId === req.authUserId;
  if (!isOwner && req.userRole !== "admin") {
    return res.status(403).json({ error: "Non autorizzato a eliminare questo annuncio" });
  }

  await db.delete(jobsTable).where(eq(jobsTable.id, parsed.data.id));
  res.status(204).send();
});

router.post("/jobs/:id/apply", async (req, res) => {
  const paramsParsed = ApplyToJobParams.safeParse({ id: Number(req.params.id) });
  if (!paramsParsed.success) return res.status(400).json({ error: "ID non valido" });

  const bodyParsed = ApplyToJobBody.safeParse(req.body);
  if (!bodyParsed.success) return res.status(400).json({ error: "Dati non validi" });

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, paramsParsed.data.id));
  if (!job || job.status !== "active") {
    return res.status(404).json({ error: "Annuncio non trovato o non attivo" });
  }

  const auth = getAuth(req);
  const userId = auth?.userId ?? null;

  // Prevent duplicate applications from the same authenticated candidate
  if (userId) {
    const [dup] = await db
      .select({ id: applicationsTable.id })
      .from(applicationsTable)
      .where(and(eq(applicationsTable.jobId, paramsParsed.data.id), eq(applicationsTable.userId, userId)))
      .limit(1);
    if (dup) {
      return res.status(409).json({ error: "Hai già inviato una candidatura per questo annuncio" });
    }
  }

  const cvUrl = typeof req.body.cvUrl === "string" ? req.body.cvUrl : null;

  const [application] = await db
    .insert(applicationsTable)
    .values({
      jobId: paramsParsed.data.id,
      userId,
      cvUrl,
      status: "sent",
      ...bodyParsed.data,
    })
    .returning();

  await db.insert(applicationEventsTable).values({
    applicationId: application.id,
    fromStatus: null,
    toStatus: "sent",
    actorUserId: userId,
  });

  // Non-blocking transactional confirmation email to candidate
  const copy = getEmailCopy(typeof req.body?.locale === "string" ? req.body.locale : "en");
  const appUrl = (process.env.APP_URL || "https://lavoro8.com").replace(/\/$/, "");
  void sendEmail({
    to: bodyParsed.data.email,
    subject: copy.appSubmittedSubject(job.title),
    html: renderEmailLayout({
      locale: typeof req.body?.locale === "string" ? req.body.locale : "en",
      heading: copy.appSubmittedHeading,
      bodyText: copy.appSubmittedBody(bodyParsed.data.name, job.title),
      ctaLabel: copy.ctaDashboard,
      ctaUrl: `${appUrl}/my-applications`,
    }),
  });

  // Non-blocking employer new-applicant notification (links to /employer; zero CV attachments)
  if (job.userId) {
    void clerkClient.users
      .getUser(job.userId)
      .then((owner) => {
        const ownerEmail =
          owner.emailAddresses.find((e) => e.id === owner.primaryEmailAddressId)?.emailAddress ??
          owner.emailAddresses[0]?.emailAddress;
        if (!ownerEmail) return;
        return sendEmail({
          to: ownerEmail,
          subject: `New applicant for "${job.title}"`,
          html: renderEmailLayout({
            locale: "en",
            heading: "New job application received",
            bodyText: `${bodyParsed.data.name} applied for "${job.title}". Review the application and download the CV securely from your employer dashboard.`,
            ctaLabel: "Open Employer Dashboard",
            ctaUrl: `${appUrl}/employer`,
          }),
        });
      })
      .catch(() => {});
  }

  res.status(201).json({ ...application, createdAt: application.createdAt.toISOString() });
});

export default router;
