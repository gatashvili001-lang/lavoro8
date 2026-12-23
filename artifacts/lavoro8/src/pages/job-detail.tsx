import { useGetJob, getGetJobQueryKey } from "@workspace/api-client-react";
import { VerifiedEmployerBadge } from "@/components/verified-employer-badge";
import { ReportJobModal } from "@/components/report-job-modal";
import { AdsterraBanner300x250 } from "@/components/adsterra-ad";
import { apiUrl } from "@/lib/native";
import { isNativeApp } from "@/lib/native";
import { Share } from "@capacitor/share";
import { useLiveJobs } from "@/lib/dynamic-jobs";
import { addApplication } from "@/lib/local-applications";
import { useParams, Link, useLocation } from "wouter";
import { NavBar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { formatCurrency, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Building2, Briefcase, Euro, ArrowLeft, Share2, CheckCircle2, Clock, Wifi, ArrowRight, MessageCircle, Send } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { isValidPhoneNumber } from "react-phone-number-input";
import { Textarea } from "@/components/ui/textarea";
import { useState, useEffect, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useUser, useAuth } from "@clerk/react";
import { CvUpload } from "@/components/cv-upload";
import { useLang } from "@/lib/lang-context";
import { useSeo } from "@/lib/use-seo";
import { LocalizedJobDescription } from "@/components/localized-job-description";
import { useAutoTranslate, useTranslatedCategory, useTranslatedContract } from "@/lib/auto-translate";
import { AutoText } from "@/components/auto-text";
import { BookmarkButton } from "@/components/bookmark-button";
import { JobAlertWidget } from "@/components/job-alert-widget";
import { JobImage } from "@/components/job-image";

const SITE_URL = "https://lavoro8.com";

function buildFormSchema(tr: (key: string) => string) {
  return z.object({
    name: z.string().min(2, tr("jobTitleMinError")),
    email: z.string().email(tr("emailInvalidError")),
    phone: z.string().refine((val) => val && isValidPhoneNumber(val), { message: tr("phoneRequiredError") || "Inserisci un numero di telefono valido" }),
    message: z.string().optional(),
  });
}

function isNew(dateStr: string | null | undefined) {
  if (!dateStr) return false;
  const diff = Date.now() - new Date(dateStr).getTime();
  return diff < 2 * 24 * 60 * 60 * 1000;
}

function relativeDate(dateStr: string | null | undefined, lang: string, tr?: (k: string) => string) {
  if (!dateStr) return "";
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24));
  if (diff <= 0) return tr ? tr("timeToday") : "Today";
  if (diff === 1) return tr ? tr("timeYesterday") : "Yesterday";
  return tr ? `${diff} ${tr("timeDaysAgo")}` : `${diff} days ago`;
}

function ShareButton({ title, city }: { title: string; city: string }) {
  const { toast } = useToast();
  const { tr } = useLang();
  function share() {
    if (navigator.share) {
      navigator.share({ title: `${title} — ${city}`, url: window.location.href });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast({ title: tr("linkCopied"), description: tr("linkCopiedDesc") });
    }
  }
  return (
    <button
      type="button"
      onClick={share}
      className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors border rounded-lg px-3 py-1.5"
    >
      <Share2 className="w-4 h-4" />
      <span className="hidden sm:inline">{tr("shareLabel")}</span>
    </button>
  );
}

function SocialShareWidget({ title, city }: { title: string; city: string }) {
  const currentUrl = typeof window !== "undefined" ? encodeURIComponent(window.location.href) : "";
  const shareText = encodeURIComponent(`Offerta di lavoro: ${title} a ${city}. Candidati subito su lavoro8.com!`);

  const whatsappUrl = `https://api.whatsapp.com/send?text=${shareText}%20${currentUrl}`;
  const telegramUrl = `https://t.me/share/url?url=${currentUrl}&text=${shareText}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${currentUrl}`;

  return (
    <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mr-1">Condividi:</span>
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white font-semibold text-xs px-3.5 py-2 rounded-xl shadow-sm transition-all"
      >
        <MessageCircle className="w-4 h-4 fill-current" />
        Condividi su WhatsApp
      </a>
      <a
        href={telegramUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 bg-[#229ED9] hover:bg-[#1f8ebd] text-white font-semibold text-xs px-3.5 py-2 rounded-xl shadow-sm transition-all"
      >
        <Send className="w-4 h-4" />
        Telegram
      </a>
      <a
        href={facebookUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 bg-[#1877F2] hover:bg-[#166fe5] text-white font-semibold text-xs px-3.5 py-2 rounded-xl shadow-sm transition-all"
      >
        <Share2 className="w-4 h-4" />
        Facebook
      </a>
    </div>
  );
}

export default function JobDetailPage() {
  const { id } = useParams();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const { user, isLoaded } = useUser();
  const { isSignedIn, getToken } = useAuth();
  const [cvUrl, setCvUrl] = useState<string | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const { tr, lang } = useLang();

  const jobId = id ? parseInt(id, 10) : 0;

  // Find job from local data first; fallback to API for jobs not in local list
  const liveJobs = useLiveJobs();
  const localJob = liveJobs.find(j => String(j.id) === String(id) || j.id === jobId);
  const { data: apiJob, isLoading: apiLoading, error: apiError } = useGetJob(jobId, {
    query: {
      enabled: !!jobId && !localJob,
      queryKey: getGetJobQueryKey(jobId),
      retry: false,
    }
  });
  const safeApiJob =
    apiJob && typeof apiJob === "object" && "title" in apiJob ? apiJob : undefined;
  const job = localJob ?? safeApiJob;
  const isLoading = !localJob && !!jobId && apiLoading;
  const error = !localJob && !apiLoading ? apiError : null;
  const preTr =
    job && typeof job === "object" && "translations" in job
      ? job.translations?.[lang]
      : undefined;
  const displayTitle = useAutoTranslate(job?.title, preTr?.title);
  const displayCategory = useTranslatedCategory(job?.category);
  const displayContract = useTranslatedContract(preTr?.contractType ?? job?.contractType);

  const allJobs = liveJobs;
  const [isSubmitting, setIsSubmitting] = useState(false);

  useSeo({
    title: job ? `${job.title} a ${job.city} - Offerte di Lavoro | lavoro8.com` : tr("jobNotFoundSeo"),
    description: job
      ? `Cerca lavoro come ${job.title} a ${job.city}? Consulta le ultime offerte di lavoro aggiornate oggi su lavoro8.com e crea il tuo CV Europass gratis.`
      : tr("jobAdUnavailableSeo"),
    path: job ? `/jobs/${job.id}` : undefined,
    noindex: !job,
    type: "article",
  });

  useEffect(() => {
    if (!job) return;

    const hasSalary = !!(job.salaryMin && job.salaryMin > 0);
    const plainDesc = (job.description || job.title || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const schemaData: Record<string, unknown> = {
      "@context": "https://schema.org/",
      "@type": "JobPosting",
      title: job.title,
      description: plainDesc || job.title,
      identifier: {
        "@type": "PropertyValue",
        name: "lavoro8.com",
        value: String(job.id),
      },
      datePosted: job.createdAt || new Date().toISOString(),
      validThrough: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
      employmentType: (job.contractType || "FULL_TIME").toUpperCase().replace(/\s+/g, "_").replace(/-/g, "_"),
      hiringOrganization: {
        "@type": "Organization",
        name: job.company || "Azienda Verificata",
        sameAs: SITE_URL,
      },
      jobLocation: {
        "@type": "Place",
        address: {
          "@type": "PostalAddress",
          addressLocality: job.city || "Italia",
          addressCountry: job.country || "IT",
        },
      },
      url: `${SITE_URL}/jobs/${job.id}`,
      ...(hasSalary ? {
        baseSalary: {
          "@type": "MonetaryAmount",
          currency: "EUR",
          value: {
            "@type": "QuantitativeValue",
            minValue: job.salaryMin,
            maxValue: job.salaryMax,
            unitText: "MONTH",
          },
        },
      } : {}),
    };

    const existing = document.getElementById("jobposting-schema-jsonld");
    if (existing) existing.remove();

    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "jobposting-schema-jsonld";
    script.textContent = JSON.stringify(schemaData);
    document.head.appendChild(script);

    return () => {
      const el = document.getElementById("jobposting-schema-jsonld");
      if (el) el.remove();
    };
  }, [job]);

  const formSchema = useMemo(() => buildFormSchema(tr), [tr]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", email: "", phone: "", message: "" },
  });

  useEffect(() => {
    if (user && isLoaded) {
      const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");
      const email = user.emailAddresses[0]?.emailAddress ?? "";
      if (fullName) form.setValue("name", fullName);
      if (email) form.setValue("email", email);
    }
  }, [user, isLoaded, form]);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!cvUrl) {
      setCvError(tr("cvRequiredError") || "Carica il tuo CV prima di inviare");
      return;
    }
    setCvError(null);
    setIsSubmitting(true);
    try {
      const token = isSignedIn ? await getToken() : null;
      const res = await fetch(apiUrl(`/api/jobs/${jobId}/apply`), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: values.name,
          email: values.email,
          phone: values.phone ?? "",
          message: values.message ?? "",
          cvUrl: cvUrl ?? null,
          cv_key: cvUrl && cvUrl.startsWith("cvs/") ? cvUrl : undefined,
        }),
      });
      if (res.status === 409) {
        setCvError("You have already applied to this job.");
        toast({ title: "Already applied", description: "You have already applied to this job.", variant: "destructive" });
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast({ title: tr("error"), description: data?.error || tr("applicationError"), variant: "destructive" });
        return;
      }
      addApplication({
        jobId,
        name: values.name,
        email: values.email,
        phone: values.phone ?? "",
        message: values.message ?? "",
        cvUrl: cvUrl ?? null,
        jobTitle: job?.title ?? "",
        jobCity: job?.city ?? "",
        jobCompany: job?.company ?? "",
        jobCategory: job?.category ?? "",
        jobCountry: job?.country ?? "",
        jobEmail: (job && "email" in job ? job.email : undefined) ?? undefined,
      });
      setIsOpen(false);
      form.reset();
      setCvUrl(null);
      setCvError(null);
      navigate("/grazie");
    } catch {
      toast({ title: tr("error"), description: tr("applicationError"), variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] flex flex-col">
        <NavBar />
        <main className="flex-1 container mx-auto px-4 py-8 max-w-4xl">
          <div className="h-8 w-32 bg-muted rounded-lg animate-pulse mb-6" />
          <div className="h-72 bg-muted rounded-2xl animate-pulse mb-6" />
          <div className="h-64 bg-muted rounded-2xl animate-pulse" />
        </main>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="min-h-[100dvh] flex flex-col">
        <NavBar />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
              <Briefcase className="w-8 h-8 text-muted-foreground" />
            </div>
            <h1 className="text-2xl font-bold mb-2 text-foreground">{tr("jobNotFoundH1")}</h1>
            <p className="text-muted-foreground mb-6">{tr("extJobUnavailable")}</p>
            <Button asChild variant="outline"><Link href="/jobs">← {tr("backToOffers")}</Link></Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const applyDialog = (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button size="lg" className="px-10 h-12 text-base font-semibold shadow-sm">
          {tr("applyNow")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[480px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-display text-primary">{tr("sendApplication")}</DialogTitle>
          <DialogDescription>
            Per: <strong className="text-foreground">{job?.title || "Offerta di lavoro"}</strong> — {job?.city || "Italia"}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem className="col-span-2">
                  <FormLabel>{tr("nameLabel")}</FormLabel>
                  <FormControl><Input placeholder={tr("fullNamePlaceholder")} {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr("emailLabel")}</FormLabel>
                  <FormControl><Input type="email" placeholder={tr("emailPlaceholder")} {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="phone" render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr("phoneLabel")} *</FormLabel>
                  <FormControl>
                    <PhoneInput
                      value={field.value}
                      onChange={field.onChange}
                      placeholder={tr("phonePlaceholder")}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
            <FormField control={form.control} name="message" render={({ field }) => (
              <FormItem>
                <FormLabel>{tr("messageLabel")}</FormLabel>
                <FormControl>
                  <Textarea placeholder={tr("shortBioPlaceholder")} className="resize-none min-h-[90px]" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <div className="space-y-1.5">
              <label className="text-sm font-medium leading-none">{tr("cvLabel")} *</label>
              <CvUpload onUploaded={(path) => { setCvUrl(path); setCvError(null); }} onClear={() => setCvUrl(null)} />
              {cvUrl && cvUrl.startsWith("cvs/") && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (!isSignedIn) {
                        setCvError("Please sign in to preview your private CV.");
                        return;
                      }
                      const token = await getToken();
                      const r = await fetch(apiUrl(`/api/cv/signed-url?key=${encodeURIComponent(cvUrl)}`), {
                        headers: token ? { Authorization: `Bearer ${token}` } : {},
                      });
                      const data = await r.json().catch(() => ({}));
                      if (r.ok && data?.url) window.open(data.url, "_blank", "noopener,noreferrer");
                      else setCvError(data?.error || "Could not preview CV");
                    } catch {
                      setCvError("Network error while previewing CV");
                    }
                  }}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Preview CV
                </button>
              )}
              {cvError && <p className="text-sm text-destructive">{cvError}</p>}
            </div>
            <Button type="submit" className="w-full h-11 text-base" disabled={isSubmitting}>
              {isSubmitting ? tr("sending") : tr("sendApplication")}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );

  const hasSalary = job.salaryMin && job.salaryMin > 0;
  const similarJobs = Array.isArray(allJobs)
    ? allJobs.filter(j => j && j.id !== job.id && j.category === job.category).slice(0, 3)
    : [];
  const jobIsNew = isNew(job.createdAt);
  const dateLabel = relativeDate(job.createdAt, lang, tr);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-muted/10">
      <NavBar />

      <main className="flex-1 container mx-auto px-4 py-6 max-w-4xl pb-28 md:pb-10">
        {/* Breadcrumb */}
        <div className="flex items-center justify-between mb-5">
          <Link href="/jobs" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            {tr("allJobs")}
          </Link>
          <div className="flex items-center gap-2">
            <BookmarkButton job={job} variant="button" />
            <ShareButton title={job.title} city={job.city} />
          </div>
        </div>

        <div className="bg-background rounded-2xl border shadow-sm overflow-hidden">
          <JobImage
            category={job.category}
            title={job.title}
            alt={displayTitle}
            className="w-full h-44 sm:h-56"
            overlay
          />
          {/* Header */}
          <div className="p-7 md:p-10 border-b">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" className="text-sm px-3 py-1">{displayCategory}</Badge>
                {jobIsNew && (
                  <Badge className="bg-green-500 text-white text-xs px-2.5 py-1 flex items-center gap-1">
                    ✦ NEW
                  </Badge>
                )}
                {job.contractType?.toLowerCase().includes("remote") && (
                  <Badge variant="outline" className="text-xs gap-1 px-2.5 py-1">
                    <Wifi className="w-3 h-3" /> Remote
                  </Badge>
                )}
              </div>
            </div>

            <h1 className="text-2xl md:text-4xl font-bold font-display mb-5 leading-tight">
              {displayTitle}
            </h1>

            {/* Meta chips */}
            <div className="flex flex-wrap gap-3 mb-6">
              {job.company && (
                <div className="flex items-center gap-2 bg-muted/60 rounded-lg px-3 py-2">
                  <Building2 className="w-4 h-4 text-primary shrink-0" />
                  <span className="font-semibold text-sm">{job.company}</span>
                  <VerifiedEmployerBadge
                    verificationStatus={(job as { company_verification_status?: string | null }).company_verification_status}
                  />
                </div>
              )}
              <div className="flex items-center gap-2 bg-muted/60 rounded-lg px-3 py-2">
                <MapPin className="w-4 h-4 text-primary shrink-0" />
                <span className="text-sm">{job.city}{job.country ? `, ${job.country}` : ""}</span>
              </div>
              {hasSalary && (
                <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                  <Euro className="w-4 h-4 text-green-600 shrink-0" />
                  <span className="font-bold text-sm text-green-700">
                    {formatCurrency(job.salaryMin)} – {formatCurrency(job.salaryMax)}
                    <span className="font-normal text-green-600 ml-0.5">/mese</span>
                  </span>
                </div>
              )}
              {job.contractType && (
                <div className="flex items-center gap-2 bg-muted/60 rounded-lg px-3 py-2">
                  <Briefcase className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-sm">{displayContract}</span>
                </div>
              )}
              <div className="flex items-center gap-2 bg-muted/60 rounded-lg px-3 py-2">
                <Clock className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-muted-foreground">{dateLabel || formatDate(job.createdAt)}</span>
              </div>
            </div>

            {/* Apply section — desktop */}
            <div className="hidden md:flex items-center gap-3 flex-wrap">
              {applyDialog}
              <ReportJobModal jobId={job.id} jobTitle={job.title} />
              {isNativeApp() && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => {
                    void Share.share({
                      title: job.title,
                      text: `${job.title} — ${job.city}`,
                      url: `https://lavoro8.com/jobs/${job.id}`,
                    }).catch(() => {});
                  }}
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </Button>
              )}
            </div>

            {/* Social Share Widget */}
            <SocialShareWidget title={job.title} city={job.city} />
          </div>

          {/* Description synced with Global Header Language */}
          <div className="p-7 md:p-10">
            <h3 className="font-display text-xl font-bold mb-5 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-primary" />
              {tr("jobDesc")}
            </h3>
            <LocalizedJobDescription
              title={job.title}
              company={job.company}
              city={job.city}
              category={job.category}
              description={job.description}
              salaryMin={job.salaryMin}
              salaryMax={job.salaryMax}
              contractType={job.contractType}
              translations={job && typeof job === "object" && "translations" in job ? job.translations : undefined}
            />
          </div>

          {/* CTA banner at bottom of description */}
          <div className="hidden md:block px-7 md:px-10 pb-8">
            <div className="flex items-center justify-between bg-primary/5 border border-primary/20 rounded-xl p-5 gap-4">
              <div>
                <p className="font-semibold text-foreground"><AutoText>Interessato a questa posizione?</AutoText></p>
                <p className="text-sm text-muted-foreground"><AutoText>Invia la tua candidatura ora — è gratis!</AutoText></p>
              </div>
              {applyDialog}
            </div>
          </div>
        </div>

        {/* Medium Rectangle Ad (Desktop & Mobile) */}
        <AdsterraBanner300x250 />

        {/* Job Alert Subscription */}
        <div className="mt-8">
          <JobAlertWidget />
        </div>
      </main>

      {/* Similar Jobs */}
      {similarJobs.length > 0 && (
        <section className="container mx-auto px-4 pb-8 max-w-4xl">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold font-display flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-primary" />
              {tr("similarJobsIn")} {job.category}
            </h2>
            <Link href={`/jobs?category=${encodeURIComponent(job.category ?? "")}`} className="text-sm text-primary hover:underline flex items-center gap-1 font-medium">
              {tr("viewAll")} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {similarJobs.map(sj => (
              <Link key={sj.id} href={`/jobs/${sj.id}`}>
                <div className="bg-background border rounded-xl p-4 hover:border-primary/40 hover:shadow-sm transition-all group">
                  <p className="font-semibold text-sm font-display group-hover:text-primary transition-colors mb-1 line-clamp-2"><AutoText>{sj.title}</AutoText></p>
                  {sj.company && <p className="text-xs text-muted-foreground mb-1">{sj.company}</p>}
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mb-2">
                    <MapPin className="w-3 h-3" />{sj.city}
                  </p>
                  {sj.salaryMin && sj.salaryMin > 0 && (
                    <p className="text-xs font-bold text-green-700">€{sj.salaryMin}–€{sj.salaryMax}/mese</p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <Footer />

      {/* Mobile sticky Apply bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 p-4 bg-background border-t shadow-lg z-40">
        <div className="flex items-center gap-3">
          {hasSalary && (
            <div className="text-left">
              <p className="text-xs text-muted-foreground">{tr("salary")}</p>
              <p className="font-bold text-green-700 text-sm">{formatCurrency(job.salaryMin)}–{formatCurrency(job.salaryMax)}/m</p>
            </div>
          )}
          {applyDialog}
        </div>
      </div>
    </div>
  );
}
