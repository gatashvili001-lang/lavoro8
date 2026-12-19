import { NavBar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Link } from "wouter";
import { ArrowLeft, Cookie } from "lucide-react";
import { useSeo } from "@/lib/use-seo";
import { AutoText } from "@/components/auto-text";

export default function CookiePolicyPage() {
  useSeo({
    title: "Cookie Policy — lavoro8.com",
    description:
      "Learn how lavoro8.com uses essential, analytics, and advertising cookies (including Google AdSense and DoubleClick DART) and how to manage your preferences.",
    path: "/cookie-policy",
  });

  return (
    <div className="min-h-[100dvh] flex flex-col bg-muted/10">
      <NavBar />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-3xl">
        <Link
          href="/"
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> <AutoText>Home</AutoText>
        </Link>

        <div className="bg-background border rounded-2xl shadow-sm p-8 md:p-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
              <Cookie className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold font-display">
                <AutoText>Cookie Policy</AutoText>
              </h1>
              <p className="text-sm text-muted-foreground">
                <AutoText>Last updated: December 2026</AutoText>
              </p>
            </div>
          </div>

          <div className="prose prose-sm max-w-none text-muted-foreground space-y-6">
            <section>
              <h2 className="font-bold text-base text-foreground mb-2">
                <AutoText>1. What Are Cookies?</AutoText>
              </h2>
              <p>
                <AutoText>
                  Cookies are small text files stored on your device when you visit a website. They help the site remember your preferences, keep you signed in, measure traffic, and display relevant advertisements.
                </AutoText>
              </p>
            </section>

            <section>
              <h2 className="font-bold text-base text-foreground mb-2">
                <AutoText>2. Types of Cookies We Use</AutoText>
              </h2>
              <ul className="list-disc pl-5 space-y-2 mt-2">
                <li>
                  <strong className="text-foreground"><AutoText>Essential Cookies:</AutoText></strong>{" "}
                  <AutoText>
                    Strictly necessary for the website to function properly (such as authentication via Clerk, language preference, saved jobs, and storing your cookie consent choice). These cannot be disabled.
                  </AutoText>
                </li>
                <li>
                  <strong className="text-foreground"><AutoText>Analytics Cookies (Optional):</AutoText></strong>{" "}
                  <AutoText>
                    Used via Google Analytics to understand how visitors interact with lavoro8.com so we can improve our job listings and user experience. These remain denied by default until you consent.
                  </AutoText>
                </li>
                <li>
                  <strong className="text-foreground"><AutoText>Advertising Cookies (Optional):</AutoText></strong>{" "}
                  <AutoText>
                    Google AdSense and third-party vendors use cookies (including the DoubleClick cookie) to serve ads based on your prior visits to lavoro8.com or other websites. Under Google Consent Mode v2, advertising cookies stay disabled in the EEA until you explicitly opt in.
                  </AutoText>
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-bold text-base text-foreground mb-2">
                <AutoText>3. Managing Your Cookie Preferences</AutoText>
              </h2>
              <p>
                <AutoText>
                  When you first visit lavoro8.com, our GDPR Cookie Consent Banner allows you to Accept All cookies, Reject Non-Essential cookies, or view Details. You can also manage or withdraw your consent at any time by clearing your browser cookies or visiting Google Ads Settings.
                </AutoText>
              </p>
              <p className="mt-2">
                <AutoText>For more information on how we process personal data, please read our</AutoText>{" "}
                <Link href="/privacy-policy" className="text-primary hover:underline font-medium">
                  <AutoText>Privacy Policy</AutoText>
                </Link>
                .
              </p>
            </section>

            <section>
              <h2 className="font-bold text-base text-foreground mb-2">
                <AutoText>4. Contact</AutoText>
              </h2>
              <p>
                <AutoText>If you have questions about our use of cookies, contact us at</AutoText>{" "}
                <a href="mailto:privacy@lavoro8.com" className="text-primary hover:underline">
                  privacy@lavoro8.com
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
