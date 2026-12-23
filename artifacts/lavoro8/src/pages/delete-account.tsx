import { Link } from "wouter";
import { NavBar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useSeo } from "@/lib/use-seo";
import { Trash2, Mail, ShieldCheck, Clock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Public account deletion page required by Google Play Data Safety policy.
 * Accessible WITHOUT signing in at https://lavoro8.com/delete-account
 */
export default function DeleteAccountPage() {
  useSeo({
    title: "Delete Account | lavoro8.com",
    description:
      "How to permanently delete your lavoro8.com account and personal data, both in-app and via email request.",
    path: "/delete-account",
  });

  return (
    <div className="min-h-[100dvh] flex flex-col bg-muted/10">
      <NavBar />
      <main className="flex-1 container mx-auto max-w-3xl px-4 py-10 space-y-8">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-red-50 border border-red-200 px-3 py-1 text-xs font-semibold text-red-700">
            <Trash2 className="w-3.5 h-3.5" />
            Account &amp; Data Deletion
          </div>
          <h1 className="text-3xl font-bold font-display text-foreground">
            How to Delete Your Lavoro8 Account
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            You can permanently delete your lavoro8.com account and associated personal data
            at any time — directly inside the app or by sending a deletion request by email.
          </p>
        </div>

        <section className="rounded-2xl border bg-background p-6 space-y-4 shadow-sm">
          <h2 className="text-lg font-bold font-display">Option 1: Delete Instantly In-App</h2>
          <ol className="list-decimal pl-5 space-y-2 text-sm text-muted-foreground">
            <li>Sign in to your lavoro8.com account.</li>
            <li>
              Open <strong className="text-foreground">Profile → Settings</strong>{" "}
              (<Link href="/profilo" className="text-primary hover:underline">/profilo</Link>).
            </li>
            <li>
              Under <strong className="text-foreground">GDPR Data &amp; Account</strong>, tap{" "}
              <strong className="text-foreground">Delete Account</strong> and confirm.
            </li>
          </ol>
          <Button asChild size="sm" variant="outline">
            <Link href="/profilo">Go to Profile Settings</Link>
          </Button>
        </section>

        <section className="rounded-2xl border bg-background p-6 space-y-4 shadow-sm">
          <h2 className="text-lg font-bold font-display">Option 2: Request Deletion by Email</h2>
          <p className="text-sm text-muted-foreground">
            If you cannot access your account, email our privacy team from the email address
            registered to your account:
          </p>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Mail className="w-4 h-4 text-primary" />
            <a
              href="mailto:privacy@lavoro8.com?subject=Account%20Deletion%20Request"
              className="text-primary hover:underline"
            >
              privacy@lavoro8.com
            </a>
          </div>
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Processing timeline: within 30 days of identity verification (usually within 48 hours).
          </p>
        </section>

        <section className="rounded-2xl border bg-background p-6 space-y-4 shadow-sm">
          <h2 className="text-lg font-bold font-display flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            What Data Is Deleted vs. Retained
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
              <p className="font-semibold text-emerald-900">Permanently Deleted</p>
              <ul className="space-y-1 text-xs text-emerald-800">
                <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> Authentication account &amp; profile</li>
                <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> Uploaded PDF CV &amp; private storage files</li>
                <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> Saved jobs &amp; job alert subscriptions</li>
                <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> Job applications &amp; messages</li>
              </ul>
            </div>
            <div className="rounded-xl border p-4 space-y-2">
              <p className="font-semibold text-foreground">Retained Only When Legally Required</p>
              <ul className="space-y-1 text-xs text-muted-foreground list-disc pl-4">
                <li>Anonymized security/moderation audit logs</li>
                <li>Tax/billing records for paid employer plans (as required by EU law)</li>
              </ul>
            </div>
          </div>
        </section>

        <div className="text-xs text-muted-foreground flex flex-wrap gap-4">
          <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>
          <Link href="/terms" className="text-primary hover:underline">Terms of Service</Link>
          <Link href="/contact" className="text-primary hover:underline">Contact Support</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
