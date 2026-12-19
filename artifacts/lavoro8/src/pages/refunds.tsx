import { NavBar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { useSeo } from "@/lib/use-seo";
import { AutoText } from "@/components/auto-text";

export default function RefundsPage() {
  useSeo({
    title: "Refund Policy — lavoro8.com",
    description: "Refund and cancellation policy for lavoro8.com Premium subscriptions.",
    path: "/refunds",
  });

  return (
    <div className="min-h-[100dvh] flex flex-col bg-muted/10">
      <NavBar />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-3xl">
        <Link href="/" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors">
          <ArrowLeft className="w-4 h-4" /> <AutoText>Home</AutoText>
        </Link>
        <div className="bg-background border rounded-2xl shadow-sm p-8 md:p-10 prose prose-sm max-w-none">
          <h1><AutoText>Refund Policy</AutoText></h1>
          <p><em><AutoText>Last updated: December 2026</AutoText></em></p>

          <h2><AutoText>1. Subscription Plans</AutoText></h2>
          <p>
            <AutoText>lavoro8.com offers optional monthly and annual Premium subscription plans for employers and job seekers. Job browsing and applying to job listings are always free for workers. Payments are processed securely through Stripe and/or Paddle as our payment partners.</AutoText>
          </p>

          <h2><AutoText>2. Cancellation</AutoText></h2>
          <p>
            <AutoText>You may cancel your subscription at any time. Cancellation takes effect at the end of the current billing period, and you retain access to Premium features until that date.</AutoText>
          </p>

          <h2><AutoText>3. 14-Day Refund Guarantee</AutoText></h2>
          <p>
            <AutoText>We offer a 14-day money-back guarantee on new subscriptions. If you are not satisfied within 14 days of your first payment, email us at</AutoText>{" "}
            <a href="mailto:info@lavoro8.com">info@lavoro8.com</a>{" "}
            <AutoText>and we will review and issue a full refund.</AutoText>
          </p>
          <p>
            <AutoText>After 14 days, subscription fees are non-refundable except where required by applicable EU consumer law.</AutoText>
          </p>

          <h2><AutoText>4. How to Request a Refund</AutoText></h2>
          <p>
            <AutoText>Email</AutoText> <a href="mailto:info@lavoro8.com">info@lavoro8.com</a> <AutoText>with:</AutoText>
          </p>
          <ul>
            <li><AutoText>Your registered email address</AutoText></li>
            <li><AutoText>The date of purchase</AutoText></li>
            <li><AutoText>The reason for your refund request (optional)</AutoText></li>
          </ul>
          <p><AutoText>Approved refunds are processed within 5–10 business days to your original payment method.</AutoText></p>

          <h2><AutoText>5. Contact</AutoText></h2>
          <p>
            lavoro8.com — <a href="mailto:info@lavoro8.com">info@lavoro8.com</a>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
