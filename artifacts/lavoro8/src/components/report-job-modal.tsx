import { useState } from "react";
import { Flag, X, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiUrl } from "@/lib/native";

const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? "";

const REPORT_REASONS = [
  { value: "scam", label: "Scam / Fraud / Upfront fee" },
  { value: "spam", label: "Spam or duplicate listing" },
  { value: "misleading", label: "Misleading salary or description" },
  { value: "discrimination", label: "Discriminatory content" },
  { value: "expired", label: "Job already closed / expired" },
  { value: "other", label: "Other" },
] as const;

interface ReportJobModalProps {
  jobId: number | string;
  jobTitle?: string;
  triggerClassName?: string;
}

export function ReportJobModal({
  jobId,
  jobTitle,
  triggerClassName = "",
}: ReportJobModalProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("scam");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(apiUrl(`/api/jobs/${encodeURIComponent(String(jobId))}/report`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason,
          details: details.trim() || undefined,
          turnstileToken: undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 503) {
        setError(data?.error || "Anti-bot verification is not configured on the server yet.");
        return;
      }
      if (!res.ok) {
        setError(data?.error || `Failed to submit report (HTTP ${res.status}).`);
        return;
      }
      setSuccess(true);
      setDetails("");
    } catch {
      setError("Network error while submitting report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setOpen(true);
          setError(null);
          setSuccess(false);
        }}
        className={`gap-1.5 text-muted-foreground hover:text-destructive hover:border-destructive/40 ${triggerClassName}`}
      >
        <Flag className="w-3.5 h-3.5" />
        Report Job
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Report Job"
        >
          <div className="w-full max-w-md rounded-2xl border bg-background p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold font-display">Report this job</h3>
                {jobTitle && (
                  <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{jobTitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {success ? (
              <div className="space-y-3 py-4 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <p className="font-semibold text-sm">Report submitted for moderation review.</p>
                <Button size="sm" onClick={() => setOpen(false)}>Close</Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Reason</label>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full h-10 rounded-lg border bg-background px-3 text-sm"
                  >
                    {REPORT_REASONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Details (optional)
                  </label>
                  <Textarea
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Describe why this listing appears suspicious or inappropriate..."
                    className="min-h-[90px] resize-none text-sm"
                    maxLength={1000}
                  />
                </div>

                {!TURNSTILE_SITE_KEY && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Anti-bot verification (Turnstile) is not configured in this environment.
                      Production reports require <code>VITE_TURNSTILE_SITE_KEY</code>.
                    </span>
                  </div>
                )}

                {error && (
                  <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="destructive" size="sm" disabled={submitting}>
                    {submitting ? "Submitting..." : "Submit Report"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
