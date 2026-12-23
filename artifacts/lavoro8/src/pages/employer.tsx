import { useState, useEffect, useCallback } from "react";
import { useAuth, useUser } from "@clerk/react";
import { Link } from "wouter";
import { NavBar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { useSeo } from "@/lib/use-seo";
import { apiUrl } from "@/lib/native";
import {
  Building2,
  Briefcase,
  Users,
  ShieldCheck,
  LogIn,
  Loader2,
  AlertCircle,
  Pause,
  Play,
  Trash2,
  Download,
  Plus,
} from "lucide-react";

const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

interface CompanyProfile {
  id: number;
  name: string;
  website: string | null;
  vatId: string | null;
  country: string | null;
  city: string | null;
  description: string | null;
  verificationStatus: string;
}

interface EmployerJob {
  id: number;
  title: string;
  company: string | null;
  city: string;
  country: string | null;
  category: string;
  contractType: string | null;
  status: string;
  isActive: boolean;
  createdAt: string;
  applicationCount: number;
}

interface ApplicantRow {
  id: number;
  jobId: number;
  name: string;
  email: string;
  phone: string | null;
  message: string | null;
  cvUrl: string | null;
  status: string;
  createdAt: string;
}

const APP_STATUSES = ["sent", "viewed", "interview", "accepted", "rejected"] as const;

export default function EmployerDashboardPage() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { user } = useUser();

  useSeo({
    title: "Employer Dashboard — lavoro8.com",
    description: "Manage your company profile, job listings, and applicants on lavoro8.com.",
    noindex: true,
  });

  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [applicants, setApplicants] = useState<ApplicantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Company form
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [vatId, setVatId] = useState("");
  const [country, setCountry] = useState("IT");
  const [city, setCity] = useState("");
  const [description, setDescription] = useState("");

  const authFetch = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const token = await getToken();
      const res = await fetch(apiUrl(path), {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(init.headers ?? {}),
        },
      });
      const ct = res.headers.get("content-type") ?? "";
      const data = ct.includes("application/json") ? await res.json() : null;
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status})`);
      }
      return data;
    },
    [getToken],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [comp, jobList] = await Promise.all([
        authFetch("/api/employer/company"),
        authFetch("/api/employer/jobs"),
      ]);
      if (comp) {
        setCompany(comp);
        setName(comp.name ?? "");
        setWebsite(comp.website ?? "");
        setVatId(comp.vatId ?? "");
        setCountry(comp.country ?? "IT");
        setCity(comp.city ?? "");
        setDescription(comp.description ?? "");
      }
      setJobs(Array.isArray(jobList) ? jobList : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load employer dashboard.");
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      void loadData();
    } else if (isLoaded) {
      setLoading(false);
    }
  }, [isLoaded, isSignedIn, loadData]);

  async function saveCompany(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const saved = await authFetch("/api/employer/company", {
        method: "PUT",
        body: JSON.stringify({ name, website, vatId, country, city, description }),
      });
      setCompany(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save company profile.");
    } finally {
      setSaving(false);
    }
  }

  async function requestVerification() {
    setError(null);
    try {
      const updated = await authFetch("/api/employer/company/verification-request", {
        method: "POST",
      });
      setCompany(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to request verification.");
    }
  }

  async function toggleJobStatus(job: EmployerJob) {
    setError(null);
    const nextStatus = job.status === "active" ? "paused" : "active";
    try {
      await authFetch(`/api/jobs/${job.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update job status.");
    }
  }

  async function deleteJob(jobId: number) {
    if (!confirm("Delete this job listing permanently?")) return;
    setError(null);
    try {
      await authFetch(`/api/jobs/${jobId}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete job.");
    }
  }

  async function loadApplicants(jobId: number) {
    setSelectedJobId(jobId);
    setError(null);
    try {
      const rows = await authFetch(`/api/employer/jobs/${jobId}/applicants`);
      setApplicants(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load applicants.");
    }
  }

  async function updateApplicantStatus(appId: number, status: string) {
    setError(null);
    try {
      await authFetch(`/api/applications/${appId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setApplicants((prev) => prev.map((a) => (a.id === appId ? { ...a, status } : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update applicant status.");
    }
  }

  async function downloadSignedCv(key: string) {
    setError(null);
    try {
      const data = await authFetch(`/api/cv/signed-url?key=${encodeURIComponent(key)}`);
      if (data?.url) window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to access CV file.");
    }
  }

  if (!isLoaded || loading) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-muted/10">
        <NavBar />
        <main className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </main>
        <Footer />
      </div>
    );
  }

  if (!isSignedIn || !user) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-muted/10">
        <NavBar />
        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <Card className="p-8 max-w-sm w-full text-center space-y-4">
            <Building2 className="w-10 h-10 text-primary mx-auto" />
            <h1 className="text-2xl font-bold font-display">Employer Dashboard</h1>
            <p className="text-sm text-muted-foreground">Sign in with your employer account to manage listings and applicants.</p>
            <Button asChild className="w-full gap-2">
              <Link href="/sign-in"><LogIn className="w-4 h-4" /> Sign In</Link>
            </Button>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  const totalApplicants = jobs.reduce((sum, j) => sum + (j.applicationCount || 0), 0);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-muted/10">
      <NavBar />
      <main className="flex-1 container mx-auto px-4 py-8 max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold font-display">Employer Dashboard</h1>
            <p className="text-sm text-muted-foreground">
              Manage your company profile, verification, job listings, and applicants.
            </p>
          </div>
          <Button asChild className="gap-2">
            <Link href="/pubblica"><Plus className="w-4 h-4" /> Post a Job</Link>
          </Button>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase font-semibold">My Jobs</p>
            <p className="text-3xl font-bold font-display mt-1">{jobs.length}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase font-semibold">Total Applicants</p>
            <p className="text-3xl font-bold font-display mt-1">{totalApplicants}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase font-semibold">Verification Status</p>
            <Badge className="mt-2" variant={company?.verificationStatus === "verified" ? "default" : "outline"}>
              {company?.verificationStatus ?? "unverified"}
            </Badge>
          </Card>
        </div>

        <Tabs defaultValue="jobs" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="jobs" className="gap-2"><Briefcase className="w-4 h-4" /> My Jobs</TabsTrigger>
            <TabsTrigger value="applicants" className="gap-2"><Users className="w-4 h-4" /> Applicants</TabsTrigger>
            <TabsTrigger value="company" className="gap-2"><Building2 className="w-4 h-4" /> Company & Verification</TabsTrigger>
          </TabsList>

          <TabsContent value="jobs">
            {jobs.length === 0 ? (
              <Card className="p-10 text-center space-y-3">
                <p className="text-muted-foreground text-sm">No job listings found for your account.</p>
                <Button asChild size="sm"><Link href="/pubblica">Create Your First Job</Link></Button>
              </Card>
            ) : (
              <div className="space-y-3">
                {jobs.map((job) => (
                  <Card key={job.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-base">{job.title}</h3>
                        <Badge variant="outline">{job.status}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {job.city}{job.country ? `, ${job.country}` : ""} · {job.category} · {job.applicationCount} applicants
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => void loadApplicants(job.id)}>
                        View Applicants
                      </Button>
                      {(job.status === "active" || job.status === "paused") && (
                        <Button size="sm" variant="outline" onClick={() => void toggleJobStatus(job)}>
                          {job.status === "active" ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => void deleteJob(job.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="applicants">
            {!selectedJobId ? (
              <Card className="p-10 text-center text-sm text-muted-foreground">
                Select a job in the "My Jobs" tab and click "View Applicants".
              </Card>
            ) : applicants.length === 0 ? (
              <Card className="p-10 text-center text-sm text-muted-foreground">
                No applicants for job #{selectedJobId} yet.
              </Card>
            ) : (
              <div className="space-y-3">
                {applicants.map((a) => (
                  <Card key={a.id} className="p-5 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-bold">{a.name}</p>
                      <p className="text-xs text-muted-foreground">{a.email}{a.phone ? ` · ${a.phone}` : ""}</p>
                      {a.message && <p className="text-sm mt-2">{a.message}</p>}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        value={a.status}
                        onChange={(e) => void updateApplicantStatus(a.id, e.target.value)}
                        className="border rounded-lg px-3 py-1.5 text-xs font-semibold bg-background"
                      >
                        {APP_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      {a.cvUrl && a.cvUrl.startsWith("cvs/") && (
                        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void downloadSignedCv(a.cvUrl!)}>
                          <Download className="w-3.5 h-3.5" /> CV PDF
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="company">
            <Card className="p-6 max-w-2xl space-y-5">
              <form onSubmit={(e) => void saveCompany(e)} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold">Company Name *</label>
                  <Input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold">Website</label>
                    <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." className="mt-1" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">VAT ID</label>
                    <Input value={vatId} onChange={(e) => setVatId(e.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Country</label>
                    <Input value={country} onChange={(e) => setCountry(e.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">City</label>
                    <Input value={city} onChange={(e) => setCity(e.target.value)} className="mt-1" />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold">Description</label>
                  <Textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1" />
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving..." : "Save Company Profile"}
                  </Button>
                  {company && company.verificationStatus === "unverified" && (
                    <Button type="button" variant="outline" className="gap-1.5" onClick={() => void requestVerification()}>
                      <ShieldCheck className="w-4 h-4" /> Request Verification
                    </Button>
                  )}
                </div>
              </form>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
      <Footer />
    </div>
  );
}
