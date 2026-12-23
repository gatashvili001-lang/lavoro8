import React, { useEffect, useRef, lazy, Suspense, Component, ErrorInfo, ReactNode } from "react";
import { LangProvider } from "@/lib/lang-context";
import { ClerkProvider, SignIn, SignUp, useClerk } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Switch, Route, useLocation, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";

import Home from "@/pages/home";
import { CookieBanner } from "@/components/cookie-banner";
import { AdSenseLoader } from "@/components/adsense-loader";
import { NativeShell } from "@/components/native-shell";
import { isNativeApp } from "@/lib/native";
import { AppSidebar } from "@/components/layout/app-sidebar";

const JobsPage = lazy(() => import("@/pages/jobs"));
const JobsRouterPage = lazy(() => import("@/pages/jobs-router"));
const JobsCountryCityLandingPage = lazy(() => import("@/pages/jobs-landing"));
const ExternalJobDetailPage = lazy(() => import("@/pages/external-job-detail"));
const PublishJobPage = lazy(() => import("@/pages/publish-job"));
const ForCompaniesPage = lazy(() => import("@/pages/for-companies"));
const PricingPage = lazy(() => import("@/pages/pricing"));
const PremiumSuccessPage = lazy(() => import("@/pages/premium-success"));
const AdminPage = lazy(() => import("@/pages/admin"));
const EmployerDashboardPage = lazy(() => import("@/pages/employer"));
const MyApplicationsPage = lazy(() => import("@/pages/my-applications"));
const ApplicationChatPage = lazy(() => import("@/pages/application-chat"));
const ProfilePage = lazy(() => import("@/pages/profile"));
const PrivacyPage = lazy(() => import("@/pages/privacy"));
const CookiePolicyPage = lazy(() => import("@/pages/cookie-policy"));
const TerminiPage = lazy(() => import("@/pages/termini"));
const RefundsPage = lazy(() => import("@/pages/refunds"));
const AboutPage = lazy(() => import("@/pages/about"));
const DeleteAccountPage = lazy(() => import("@/pages/delete-account"));
const ContactPage = lazy(() => import("@/pages/contact"));
const ThankYouPage = lazy(() => import("@/pages/thank-you"));
const BlogPage = lazy(() => import("@/pages/blog"));
const BlogPostPage = lazy(() => import("@/pages/blog-post"));
const FaqPage = lazy(() => import("@/pages/faq"));
const TrustSafetyPage = lazy(() => import("@/pages/trust-safety"));
const CvBuilderPage = lazy(() => import("@/pages/cv-builder"));
const NotFound = lazy(() => import("@/pages/not-found"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes("401") || msg.includes("Unauthorized")) return false;
        return failureCount < 2;
      },
    },
  },
});

const rawClerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || "";
if (!rawClerkKey && typeof window !== "undefined") {
  console.error("[Clerk] VITE_CLERK_PUBLISHABLE_KEY is not set.");
}
const clerkPubKey = (typeof window !== "undefined"
  ? publishableKeyFromHost(window.location.hostname, rawClerkKey)
  : rawClerkKey) || rawClerkKey;

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL || undefined;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: typeof window !== "undefined" ? `${window.location.origin}${basePath}/logo.svg` : `${basePath}/logo.svg`,
    socialButtonsVariant: "blockButton" as const,
  },
  variables: {
    colorPrimary: "hsl(224, 71%, 40%)",
    colorForeground: "hsl(220, 30%, 15%)",
    colorMutedForeground: "hsl(220, 15%, 45%)",
    colorDanger: "hsl(0, 85%, 60%)",
    colorBackground: "hsl(40, 20%, 98%)",
    colorInput: "hsl(0, 0%, 100%)",
    colorInputForeground: "hsl(220, 30%, 15%)",
    colorNeutral: "hsl(40, 10%, 75%)",
    fontFamily: "'Inter', sans-serif",
    borderRadius: "0.5rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white rounded-2xl w-[460px] max-w-full overflow-hidden shadow-xl border border-border",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-foreground font-bold font-display",
    headerSubtitle: "text-muted-foreground",
    socialButtonsBlockButtonText: "text-foreground font-medium",
    formFieldLabel: "text-foreground font-medium",
    footerActionLink: "text-primary font-semibold hover:underline",
    footerActionText: "text-muted-foreground",
    dividerText: "text-muted-foreground",
    identityPreviewEditButton: "text-primary",
    formFieldSuccessText: "text-green-600",
    alertText: "text-foreground",
    logoBox: "mb-1",
    logoImage: "h-8 w-auto",
    socialButtonsBlockButton: "border border-border bg-white hover:bg-muted/40 transition-colors",
    formButtonPrimary: "bg-primary hover:bg-primary/90 text-white font-semibold",
    formFieldInput: "border-border bg-white text-foreground placeholder:text-muted-foreground",
    footerAction: "bg-transparent",
    dividerLine: "bg-border",
    alert: "bg-destructive/10 border border-destructive/20 rounded-lg",
    otpCodeFieldInput: "border-border",
    formFieldRow: "gap-4",
    main: "gap-5",
    ...(isNativeApp()
      ? {
          socialButtons: { display: "none" },
          dividerRow: { display: "none" },
        }
      : {}),
  },
};

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-muted/20 px-4 py-8">
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
      />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-muted/20 px-4 py-8">
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
      />
    </div>
  );
}



function OnlinePinger() {
  useEffect(() => {
    const sid = Math.random().toString(36).slice(2);
    const ping = () => fetch("/api/online/ping", {
      method: "POST",
      headers: { "x-session-id": sid },
    }).catch(() => {});
    ping();
    const iv = setInterval(ping, 60000);
    return () => clearInterval(iv);
  }, []);
  return null;
}

function ClerkQueryClientCacheInvalidator() {
  const clerk = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!clerk || typeof clerk.addListener !== "function") return;
    try {
      const unsubscribe = clerk.addListener(({ user }) => {
        const userId = user?.id ?? null;
        if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
          qc.clear();
        }
        prevUserIdRef.current = userId;
      });
      return unsubscribe;
    } catch (_) {
      return undefined;
    }
  }, [clerk, qc]);

  return null;
}

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function Router() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/jobs" component={JobsPage} />
        <Route path="/jobs/ext/:id" component={ExternalJobDetailPage} />
        <Route path="/jobs/:country/:city" component={JobsCountryCityLandingPage} />
        <Route path="/jobs/:id" component={JobsRouterPage} />
        <Route path="/pubblica" component={PublishJobPage} />
        <Route path="/aziende" component={ForCompaniesPage} />
        <Route path="/pricing" component={PricingPage} />
        <Route path="/premium/success" component={PremiumSuccessPage} />
        <Route path="/admin" component={AdminPage} />
        <Route path="/employer" component={EmployerDashboardPage} />
        <Route path="/my-applications/:id" component={ApplicationChatPage} />
        <Route path="/my-applications" component={MyApplicationsPage} />
        <Route path="/profilo" component={ProfilePage} />
        <Route path="/profile" component={ProfilePage} />
        <Route path="/privacy" component={PrivacyPage} />
        <Route path="/privacy-policy" component={PrivacyPage} />
        <Route path="/termini" component={TerminiPage} />
        <Route path="/terms" component={TerminiPage} />
        <Route path="/cookie-policy" component={CookiePolicyPage} />
        <Route path="/refunds" component={RefundsPage} />
        <Route path="/about" component={AboutPage} />
        <Route path="/delete-account" component={DeleteAccountPage} />
        <Route path="/trust-safety" component={TrustSafetyPage} />
        <Route path="/crea-cv" component={CvBuilderPage} />
        <Route path="/cv-builder" component={CvBuilderPage} />
        <Route path="/contact" component={ContactPage} />
        <Route path="/grazie" component={ThankYouPage} />
        <Route path="/blog/:slug" component={BlogPostPage} />
        <Route path="/blog" component={BlogPage} />
        <Route path="/guides/:slug" component={BlogPostPage} />
        <Route path="/guides" component={BlogPage} />
        <Route path="/faq" component={FaqPage} />
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: "Bentornato",
            subtitle: "Accedi al tuo account lavoro8.com",
          },
        },
        signUp: {
          start: {
            title: "Crea il tuo account",
            subtitle: "Trova lavoro in Italia con lavoro8.com",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <OnlinePinger />
        <TooltipProvider>
          <NativeShell />
          <AdSenseLoader />
          <AppSidebar />
          <Router />
          <Toaster />
          <CookieBanner />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  public state = { hasError: false, error: null as Error | null };

  public static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4 text-center">
          <div className="max-w-md p-8 border rounded-2xl bg-card shadow-sm space-y-4">
            <h2 className="text-xl font-bold font-display text-foreground">Caricamento in corso...</h2>
            <p className="text-sm text-muted-foreground">Aggiornamento delle offerte di lavoro su Lavoro8.com.</p>
            {this.state.error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-mono rounded-lg text-left overflow-auto max-h-32">
                {this.state.error.toString()}
              </div>
            )}
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-primary text-primary-foreground font-semibold rounded-xl text-sm"
            >
              Ricarica pagina
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  return (
    <ErrorBoundary>
      <LangProvider>
        <WouterRouter base={basePath}>
          <Suspense fallback={<RouteFallback />}>
            <ClerkProviderWithRoutes />
          </Suspense>
          <Analytics />
          <SpeedInsights />
        </WouterRouter>
      </LangProvider>
    </ErrorBoundary>
  );
}

export default App;
