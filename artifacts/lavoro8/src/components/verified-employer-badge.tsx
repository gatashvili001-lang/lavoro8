import { ShieldCheck } from "lucide-react";

interface VerifiedEmployerBadgeProps {
  verificationStatus?: string | null;
  className?: string;
}

/**
 * Renders a "Verified Employer" badge strictly when the server-verified
 * company status is "verified". Never renders for unverified/null jobs.
 */
export function VerifiedEmployerBadge({
  verificationStatus,
  className = "",
}: VerifiedEmployerBadgeProps) {
  if (verificationStatus !== "verified") return null;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ${className}`}
      title="Verified Employer"
    >
      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
      <span>Verified Employer</span>
    </span>
  );
}
