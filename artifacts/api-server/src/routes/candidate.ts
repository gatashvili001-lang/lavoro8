import { Router } from "express";
import { clerkClient } from "@clerk/express";
import {
  db,
  userProfilesTable,
  savedJobsTable,
  applicationsTable,
  applicationMessagesTable,
  applicationEventsTable,
  jobsTable,
} from "@workspace/db";
import { eq, and, inArray, sql } from "drizzle-orm";
import {
  requireAuth,
  getOrCreateUserProfile,
  type AuthenticatedRequest,
} from "../middlewares/auth";
import { deletePrivateObject, getS3Config } from "../lib/s3Storage";

const router = Router();

// ─── Candidate Profile ───────────────────────────────────────────────────────
router.get("/me/profile", requireAuth, async (req: AuthenticatedRequest, res) => {
  const profile = await getOrCreateUserProfile(req.authUserId!);
  res.json(profile);
});

router.put("/me/profile", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  await getOrCreateUserProfile(userId);

  const body = req.body ?? {};
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (typeof body.fullName === "string") patch.fullName = body.fullName.trim().slice(0, 120);
  if (typeof body.phone === "string") patch.phone = body.phone.trim().slice(0, 40);
  if (typeof body.locale === "string") patch.locale = body.locale.trim().slice(0, 10);
  if (Array.isArray(body.preferredCountries)) {
    patch.preferredCountries = body.preferredCountries.filter((x: unknown) => typeof x === "string").slice(0, 25);
  }
  if (Array.isArray(body.preferredCategories)) {
    patch.preferredCategories = body.preferredCategories.filter((x: unknown) => typeof x === "string").slice(0, 20);
  }
  if (Array.isArray(body.skills)) {
    patch.skills = body.skills.filter((x: unknown) => typeof x === "string").slice(0, 50);
  }
  if (Array.isArray(body.experienceJson)) {
    patch.experienceJson = body.experienceJson.slice(0, 30);
  }

  const [updated] = await db
    .update(userProfilesTable)
    .set(patch)
    .where(eq(userProfilesTable.userId, userId))
    .returning();

  res.json(updated);
});

// ─── Saved Jobs ──────────────────────────────────────────────────────────────
router.get("/saved-jobs", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  const rows = await db
    .select({
      jobId: savedJobsTable.jobId,
      savedAt: savedJobsTable.createdAt,
      title: jobsTable.title,
      company: jobsTable.company,
      city: jobsTable.city,
      country: jobsTable.country,
      category: jobsTable.category,
      salaryMin: jobsTable.salaryMin,
      salaryMax: jobsTable.salaryMax,
      contractType: jobsTable.contractType,
      status: jobsTable.status,
    })
    .from(savedJobsTable)
    .innerJoin(jobsTable, eq(savedJobsTable.jobId, jobsTable.id))
    .where(eq(savedJobsTable.userId, userId))
    .orderBy(sql`${savedJobsTable.createdAt} desc`);

  res.json(rows.map((r) => ({ ...r, savedAt: r.savedAt.toISOString() })));
});

router.post("/saved-jobs/:jobId", requireAuth, async (req: AuthenticatedRequest, res) => {
  const jobId = Number(req.params.jobId);
  if (!jobId) {
    res.status(400).json({ error: "Invalid jobId" });
    return;
  }
  const [job] = await db.select({ id: jobsTable.id }).from(jobsTable).where(eq(jobsTable.id, jobId));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  await db
    .insert(savedJobsTable)
    .values({ userId: req.authUserId!, jobId })
    .onConflictDoNothing();

  res.status(201).json({ saved: true, jobId });
});

router.delete("/saved-jobs/:jobId", requireAuth, async (req: AuthenticatedRequest, res) => {
  const jobId = Number(req.params.jobId);
  if (!jobId) {
    res.status(400).json({ error: "Invalid jobId" });
    return;
  }
  await db
    .delete(savedJobsTable)
    .where(and(eq(savedJobsTable.userId, req.authUserId!), eq(savedJobsTable.jobId, jobId)));

  res.status(204).send();
});

// ─── GDPR Data Export ────────────────────────────────────────────────────────
router.get("/me/export", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  const profile = await getOrCreateUserProfile(userId);
  const savedJobs = await db.select().from(savedJobsTable).where(eq(savedJobsTable.userId, userId));
  const applications = await db.select().from(applicationsTable).where(eq(applicationsTable.userId, userId));
  const appIds = applications.map((a) => a.id);

  const messages = appIds.length > 0
    ? await db.select().from(applicationMessagesTable).where(inArray(applicationMessagesTable.applicationId, appIds))
    : [];
  const events = appIds.length > 0
    ? await db.select().from(applicationEventsTable).where(inArray(applicationEventsTable.applicationId, appIds))
    : [];

  res.json({
    exportedAt: new Date().toISOString(),
    profile,
    savedJobs,
    applications,
    messages,
    applicationEvents: events,
  });
});

// ─── GDPR Account Deletion ───────────────────────────────────────────────────
router.delete("/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  const warnings: string[] = [];

  const [profile] = await db
    .select()
    .from(userProfilesTable)
    .where(eq(userProfilesTable.userId, userId));

  // 1. Delete private CV object from R2/S3 if present
  if (profile?.defaultCvKey && getS3Config()) {
    try {
      await deletePrivateObject(profile.defaultCvKey);
    } catch {
      warnings.push("Private CV object could not be removed from storage immediately.");
    }
  }

  // 2. Remove personal DB rows
  await db.delete(savedJobsTable).where(eq(savedJobsTable.userId, userId));
  await db.delete(applicationsTable).where(eq(applicationsTable.userId, userId));
  await db.delete(userProfilesTable).where(eq(userProfilesTable.userId, userId));

  // 3. Delete Clerk user account
  try {
    await clerkClient.users.deleteUser(userId);
  } catch {
    warnings.push("Clerk user record could not be deleted automatically.");
  }

  res.json({ deleted: true, warnings });
});

export default router;
