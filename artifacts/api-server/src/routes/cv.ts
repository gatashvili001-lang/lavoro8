import express, { Router } from "express";
import { db, userProfilesTable, applicationsTable, jobsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthenticatedRequest } from "../middlewares/auth";
import {
  MAX_PDF_BYTES,
  validatePdfBuffer,
  generatePrivateCvKey,
  putPrivateObject,
  deletePrivateObject,
  getSignedDownloadUrl,
  getS3Config,
} from "../lib/s3Storage";

const router = Router();

// Upload private PDF CV (raw binary body, Content-Type: application/pdf, max 5 MB)
router.post(
  "/cv/upload",
  requireAuth,
  express.raw({ type: "application/pdf", limit: MAX_PDF_BYTES }),
  async (req: AuthenticatedRequest, res) => {
    if (!getS3Config()) {
      res.status(503).json({ error: "Private CV storage is not configured on this server yet." });
      return;
    }

    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const check = validatePdfBuffer(buffer, req.headers["content-type"]?.split(";")[0]?.trim());
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    const userId = req.authUserId!;
    const key = generatePrivateCvKey(userId);
    await putPrivateObject(key, buffer, "application/pdf");

    await db
      .update(userProfilesTable)
      .set({ defaultCvKey: key, updatedAt: new Date() })
      .where(eq(userProfilesTable.userId, userId));

    res.status(201).json({ cvKey: key });
  },
);

// Generate short-lived (5 min) signed download URL with strict authorization
router.get("/cv/signed-url", requireAuth, async (req: AuthenticatedRequest, res) => {
  const key = typeof req.query.key === "string" ? req.query.key : "";
  if (!key || !key.startsWith("cvs/")) {
    res.status(400).json({ error: "Invalid CV key" });
    return;
  }

  if (!getS3Config()) {
    res.status(503).json({ error: "Private CV storage is not configured on this server yet." });
    return;
  }

  const userId = req.authUserId!;
  const isAdmin = req.userRole === "admin";
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  const isOwner = key.startsWith(`cvs/${safeUser}/`);

  let isAuthorizedEmployer = false;
  if (!isAdmin && !isOwner && req.userRole === "employer") {
    const [match] = await db
      .select({ appId: applicationsTable.id })
      .from(applicationsTable)
      .innerJoin(jobsTable, eq(applicationsTable.jobId, jobsTable.id))
      .where(and(eq(applicationsTable.cvUrl, key), eq(jobsTable.userId, userId)))
      .limit(1);
    isAuthorizedEmployer = Boolean(match);
  }

  if (!isAdmin && !isOwner && !isAuthorizedEmployer) {
    res.status(403).json({ error: "Forbidden: you are not authorized to access this CV" });
    return;
  }

  const url = getSignedDownloadUrl(key, 300);
  res.json({ url, expiresInSeconds: 300 });
});

// Delete own CV object (owner or admin only)
router.delete("/cv", requireAuth, async (req: AuthenticatedRequest, res) => {
  const key = typeof req.query.key === "string" ? req.query.key : "";
  if (!key || !key.startsWith("cvs/")) {
    res.status(400).json({ error: "Invalid CV key" });
    return;
  }

  const userId = req.authUserId!;
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  const isOwner = key.startsWith(`cvs/${safeUser}/`);
  if (!isOwner && req.userRole !== "admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  if (getS3Config()) {
    await deletePrivateObject(key);
  }

  await db
    .update(userProfilesTable)
    .set({ defaultCvKey: null, updatedAt: new Date() })
    .where(and(eq(userProfilesTable.userId, userId), eq(userProfilesTable.defaultCvKey, key)));

  res.status(204).send();
});

export default router;
