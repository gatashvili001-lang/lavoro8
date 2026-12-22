import { useState } from "react";
import { Bell, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface JobAlertBannerProps {
  defaultCity?: string;
  defaultCategory?: string;
  className?: string;
}

/**
 * Clean, free Job Alerts email subscription banner wired to POST /api/job-alerts.
 * Shows honest success/error feedback and never fakes a successful subscription.
 */
export function JobAlertBanner({
  defaultCity = "",
  defaultCategory = "",
  className = "",
}: JobAlertBannerProps) {
  const [email, setEmail] = useState("");
  const [city, setCity] = useState(defaultCity);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/job-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          city: city.trim() || undefined,
          category: defaultCategory || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        setError("You are already subscribed to alerts for this selection.");
        return;
      }
      if (!res.ok) {
        setError(data?.error || `Subscription failed (HTTP ${res.status}).`);
        return;
      }
      setSubscribed(true);
      setEmail("");
    } catch {
      setError("Network error. Please try again later.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      className={`w-full max-w-4xl mx-auto rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-5 sm:p-6 shadow-sm ${className}`}
      aria-label="Job Alerts Subscription"
    >
      {subscribed ? (
        <div className="flex items-center gap-3 text-emerald-800">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <p className="text-sm font-semibold">
            Subscribed! You&apos;ll get new job alerts soon.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Bell className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold font-display text-foreground leading-tight">
                Free Job Alerts
              </h3>
              <p className="text-xs text-muted-foreground">
                Get the newest matching jobs sent straight to your inbox.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              className="bg-background flex-1"
            />
            <Input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City or keyword (optional)"
              className="bg-background sm:w-52"
            />
            <Button type="submit" disabled={submitting} className="shrink-0">
              {submitting ? "Subscribing..." : "Subscribe for Free"}
            </Button>
          </div>

          {error && (
            <div className="flex items-center gap-1.5 text-xs text-destructive font-medium">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
