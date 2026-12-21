import type { Request, Response, NextFunction } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import { db, userProfilesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { sendEmail, renderEmailLayout } from "../lib/email";

export type UserRole = "candidate" | "employer" | "admin";

export interface AuthenticatedRequest extends Request {
  authUserId?: string;
  userRole?: UserRole;
  userEmail?: string | null;
}

function getServerAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

async function resolveUserEmail(userId: string): Promise<string | null> {
  try {
    const user = await clerkClient.users.getUser(userId);
    const primary = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)
      ?? user.emailAddresses[0];
    return primary?.emailAddress?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

export async function getOrCreateUserProfile(userId: string) {
  const [existing] = await db
    .select()
    .from(userProfilesTable)
    .where(eq(userProfilesTable.userId, userId));

  if (existing) return existing;

  const [created] = await db
    .insert(userProfilesTable)
    .values({ userId, role: "candidate" })
    .onConflictDoNothing()
    .returning();

  if (created) {
    // Non-blocking welcome email on first profile creation
    void resolveUserEmail(userId).then((email) => {
      if (!email) return;
      const appUrl = (process.env.APP_URL || "https://lavoro8.com").replace(/\/$/, "");
      return sendEmail({
        to: email,
        subject: "Welcome to lavoro8.com",
        html: renderEmailLayout({
          locale: "en",
          heading: "Welcome to lavoro8.com",
          bodyText: "Your account is ready. Complete your profile, upload your CV, and start applying to verified jobs across Europe.",
          ctaLabel: "Open Profile",
          ctaUrl: `${appUrl}/profilo`,
        }),
      });
    }).catch(() => {});
    return created;
  }

  const [refetched] = await db
    .select()
    .from(userProfilesTable)
    .where(eq(userProfilesTable.userId, userId));
  return refetched;
}

/**
 * Verifies Clerk session token server-side.
 * Returns 401 if unauthenticated.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const auth = getAuth(req);
  const userId = auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  req.authUserId = userId;
  try {
    const profile = await getOrCreateUserProfile(userId);
    req.userRole = (profile?.role as UserRole) ?? "candidate";
  } catch {
    req.userRole = "candidate";
  }
  next();
}

/**
 * Requires authenticated user to hold one of the specified roles.
 * For "admin", also allows matches against server-only ADMIN_EMAILS env var.
 * Never trusts client-supplied role or VITE_ADMIN_EMAILS.
 */
export function requireRole(...allowed: UserRole[]) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    const auth = getAuth(req);
    const userId = auth?.userId;
    if (!userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    req.authUserId = userId;
    const profile = await getOrCreateUserProfile(userId);
    const dbRole = (profile?.role as UserRole) ?? "candidate";
    req.userRole = dbRole;

    if (allowed.includes(dbRole)) {
      next();
      return;
    }

    if (allowed.includes("admin")) {
      const adminEmails = getServerAdminEmails();
      if (adminEmails.length > 0) {
        const email = await resolveUserEmail(userId);
        req.userEmail = email;
        if (email && adminEmails.includes(email)) {
          req.userRole = "admin";
          next();
          return;
        }
      }
    }

    res.status(403).json({ error: "Forbidden: insufficient permissions" });
  };
}

export const requireEmployer = requireRole("employer", "admin");
export const requireAdmin = requireRole("admin");
