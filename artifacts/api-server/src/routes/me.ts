import { Router } from "express";
import { db, userProfilesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  requireAuth,
  getOrCreateUserProfile,
  type AuthenticatedRequest,
} from "../middlewares/auth";

const router = Router();

// Returns the authenticated user's profile (auto-creates a default 'candidate' row on first call)
router.get("/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  const profile = await getOrCreateUserProfile(userId);
  res.json(profile);
});

// Safe onboarding role switch strictly between 'candidate' and 'employer'.
// Users can NEVER self-assign 'admin'.
router.patch("/me/role", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  const nextRole = req.body?.role;
  if (nextRole !== "candidate" && nextRole !== "employer") {
    res.status(400).json({ error: "Role must be 'candidate' or 'employer'" });
    return;
  }

  const current = await getOrCreateUserProfile(userId);
  if (current?.role === "admin") {
    res.status(403).json({ error: "Admin role cannot be changed via this endpoint" });
    return;
  }

  const [updated] = await db
    .update(userProfilesTable)
    .set({ role: nextRole, updatedAt: new Date() })
    .where(eq(userProfilesTable.userId, userId))
    .returning();

  res.json(updated);
});

export default router;
