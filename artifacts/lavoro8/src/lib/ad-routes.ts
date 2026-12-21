/**
 * Strict AdSense route exclusion helper.
 * Ads are NEVER allowed on auth, candidate/employer dashboards, admin, or CV builder routes.
 */
const EXCLUDED_PREFIXES = [
  "/sign-in",
  "/sign-up",
  "/profilo",
  "/profile",
  "/my-applications",
  "/employer",
  "/admin",
  "/crea-cv",
  "/cv-builder",
  "/premium/success",
  "/grazie",
];

export function isAdAllowedRoute(pathname: string): boolean {
  const path = (pathname || "/").toLowerCase();
  return !EXCLUDED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}
