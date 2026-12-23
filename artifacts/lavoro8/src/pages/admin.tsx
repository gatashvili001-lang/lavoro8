import { useState } from "react";
import { useUser, useAuth } from "@clerk/react";
import { Link } from "wouter";
import { ShieldAlert, LogIn } from "lucide-react";
import { NavBar } from "@/components/layout/navbar";
import { useSeo } from "@/lib/use-seo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { Users, Star, Briefcase, CheckCircle2, Trash2, Clock, TrendingUp, Mail, MessageCircle, Eye, XCircle, Send, Loader2, ChevronDown } from "lucide-react";
import { customFetch } from "@workspace/api-client-react";
import { 
  useListApplications, 
  useAdminListReviews, 
  getAdminListReviewsQueryKey,
  useApproveReview,
  useDeleteReview,
  getListJobsQueryKey,
  useDeleteJob,
  useGetJobStats,
  useListContactMessages,
} from "@workspace/api-client-react";
import { useOnlineCount } from "@/lib/online";
import { useLiveJobs } from "@/lib/dynamic-jobs";
import { apiUrl } from "@/lib/native";

const ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS ?? "info@lavoro8.com")
  .split(",")
  .map((e: string) => e.trim().toLowerCase())
  .filter(Boolean);

export default function AdminPage() {
  const { user, isLoaded, isSignedIn } = useUser();

  useSeo({
    title: "Admin",
    description: "Pannello di amministrazione lavoro8.com.",
    noindex: true,
  });

  if (!isLoaded) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-muted/10 items-center justify-center px-4">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isSignedIn || !user) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-gradient-to-br from-blue-950 to-blue-900 items-center justify-center px-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full space-y-6 text-center">
          <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto">
            <Briefcase className="w-8 h-8 text-blue-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-foreground">Admin Panel</h1>
            <p className="text-sm text-muted-foreground mt-1">Sign in with your administrator account to continue.</p>
          </div>
          <div className="flex flex-col gap-2">
            <Button asChild className="w-full h-11 text-base font-semibold gap-2">
              <Link href="/sign-in"><LogIn className="w-4 h-4" /> Sign In</Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href="/">Back to Home</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const email = user.primaryEmailAddress?.emailAddress?.toLowerCase() ?? "";
  const isRoleAdmin = (user.publicMetadata as { role?: string } | undefined)?.role === "admin";
  const isAllowedEmail = Boolean(email) && ADMIN_EMAILS.includes(email);

  if (!isRoleAdmin && !isAllowedEmail) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-muted/10 items-center justify-center px-4">
        <div className="bg-background border rounded-2xl shadow-sm p-8 max-w-sm w-full space-y-4 text-center">
          <div className="w-14 h-14 bg-red-100 rounded-2xl flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7 text-red-600" />
          </div>
          <h1 className="text-xl font-bold font-display text-foreground">Access Denied</h1>
          <p className="text-sm text-muted-foreground">
            Your account ({email || "unknown"}) does not have administrator access.
          </p>
          <Button asChild variant="outline" className="w-full">
            <Link href="/">Back to Home</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <AdminDashboard />;
}

function StatCard({ label, value, icon: Icon, color }: { label: string; value: string | number; icon: React.ElementType; color: string }) {
  return (
    <div className={`bg-background rounded-xl border p-5 flex items-center gap-4 shadow-sm`}>
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold font-display tabular-nums">{value}</p>
        <p className="text-sm text-muted-foreground font-medium">{label}</p>
      </div>
    </div>
  );
}

import React from "react";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending:  { label: "Inviata",         color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  viewed:   { label: "Visualizzata",    color: "bg-blue-100 text-blue-800 border-blue-200" },
  replied:  { label: "Risposta inviata",color: "bg-purple-100 text-purple-800 border-purple-200" },
  accepted: { label: "Accettata",       color: "bg-green-100 text-green-800 border-green-200" },
  rejected: { label: "Non selezionato", color: "bg-red-100 text-red-700 border-red-200" },
};

function AdminApplicationCard({ app }: { app: any }) {
  const [open, setOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const qc = useQueryClient();

  const { data: chatData } = useQuery({
    queryKey: ["admin-chat", app.id],
    queryFn: () => customFetch(`/api/applications/${app.id}/messages`),
    enabled: open,
  });

  const sendMutation = useMutation({
    mutationFn: (text: string) =>
      customFetch(`/api/applications/${app.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ text, senderType: "admin" }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-chat", app.id] });
      setReplyText("");
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status: string) =>
      customFetch(`/api/applications/${app.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["applications"] }),
  });

  const cfg = STATUS_LABELS[(app as any).status ?? "pending"] ?? STATUS_LABELS.pending;
  const messages: any[] = (chatData as any)?.messages ?? [];

  return (
    <div className="border rounded-xl bg-background overflow-hidden">
      <div className="flex items-start gap-3 p-4 cursor-pointer" onClick={() => setOpen(o => !o)}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm">{app.name}</span>
            <a href={`mailto:${app.email}`} className="text-xs text-blue-600 hover:underline" onClick={e => e.stopPropagation()}>{app.email}</a>
            <span className={`inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full border ${cfg.color}`}>{cfg.label}</span>
            {(app as any).status === "replied" && <span className="text-xs font-medium text-purple-700">● Risposta</span>}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">
            Job #{app.jobId} · {app.phone || "—"} · {app.createdAt ? new Date(app.createdAt).toLocaleDateString("it-IT") : ""}
          </div>
          {app.cvUrl && (
            <a href={app.cvUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline mt-0.5 inline-block" onClick={e => e.stopPropagation()}>
              📄 Download CV
            </a>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </div>

      {open && (
        <div className="border-t px-4 pb-4 space-y-3">
          <div className="flex flex-wrap gap-1.5 pt-3">
            <span className="text-xs font-medium text-muted-foreground mr-1">Stato:</span>
            {["pending","viewed","replied","accepted","rejected"].map(s => (
              <button
                key={s}
                onClick={() => statusMutation.mutate(s)}
                className={`text-xs px-2 py-0.5 rounded-full border font-medium transition-all ${
                  (app as any).status === s ? STATUS_LABELS[s].color + " ring-2 ring-offset-1 ring-primary/30" : "border-muted text-muted-foreground hover:border-primary/50"
                }`}
              >
                {STATUS_LABELS[s].label}
              </button>
            ))}
          </div>

          {app.message && (
            <div className="bg-muted/50 rounded-lg p-3 text-sm">
              <p className="text-xs font-semibold text-muted-foreground mb-1">Messaggio candidato:</p>
              <p className="whitespace-pre-wrap">{app.message}</p>
            </div>
          )}

          {(app as any).jobEmail && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
              <p className="text-xs font-semibold text-amber-800">📤 Inoltra candidatura all'azienda</p>
              <p className="text-xs text-amber-700">
                Azienda: <strong>{(app as any).jobCompany}</strong> · Email: <strong>{(app as any).jobEmail}</strong>
              </p>
              <a
                href={`mailto:${(app as any).jobEmail}?subject=${encodeURIComponent(`Candidatura per ${(app as any).jobTitle || "offerta"} — ${app.name}`)}&body=${encodeURIComponent(
                  `Buongiorno,\n\nLe inoltriamo la candidatura ricevuta tramite lavoro8.com per la posizione "${(app as any).jobTitle || "offerta"}" presso ${(app as any).jobCompany || "la vostra azienda"}.\n\nCandidato: ${app.name}\nEmail: ${app.email}\nTelefono: ${app.phone || "—"}\n${app.message ? `Presentazione: ${app.message}\n` : ""}${app.cvUrl ? `CV: ${app.cvUrl}\n` : ""}\nPer contattare il candidato scriva direttamente all'email sopra indicata o al numero di telefono.\n\nCordiali saluti,\nTeam lavoro8.com`
                )}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-md transition-colors"
                onClick={e => e.stopPropagation()}
              >
                <Mail className="w-3.5 h-3.5" /> Apri email per {(app as any).jobCompany}
              </a>
            </div>
          )}

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {messages.map((msg: any) => (
              <div key={msg.id} className={`flex ${msg.senderType === "admin" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${msg.senderType === "admin" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                  {msg.senderType !== "admin" && <p className="text-[10px] font-bold mb-0.5 opacity-60">CANDIDATO</p>}
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                  {msg.attachmentUrl && <a href={msg.attachmentUrl} target="_blank" rel="noopener noreferrer" className="text-xs underline block mt-1">📎 Allegato</a>}
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <Textarea
              value={replyText}
              onChange={e => setReplyText(e.target.value)}
              placeholder="Rispondi al candidato..."
              className="resize-none min-h-[60px] text-sm"
              onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { if (replyText.trim()) sendMutation.mutate(replyText.trim()); } }}
            />
            <Button
              size="sm"
              className="self-end"
              disabled={!replyText.trim() || sendMutation.isPending}
              onClick={() => { if (replyText.trim()) sendMutation.mutate(replyText.trim()); }}
            >
              {sendMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminDashboard() {
  const queryClient = useQueryClient();
  const [searchApps, setSearchApps] = useState("");
  const onlineCount = useOnlineCount();
  const onlineData = { online: onlineCount };
  
  const { data: applications, isLoading: appsLoading } = useListApplications();
  const { data: reviews, isLoading: reviewsLoading } = useAdminListReviews();
  const jobs = useLiveJobs();
  const jobsLoading = false;
  const { data: stats } = useGetJobStats();
  const { data: contactMessages, isLoading: contactLoading } = useListContactMessages();

  const approveReview = useApproveReview();
  const deleteReview = useDeleteReview();
  const deleteJob = useDeleteJob();

  const handleApproveReview = (id: number) => {
    approveReview.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getAdminListReviewsQueryKey() })
    });
  };

  const handleDeleteReview = (id: number) => {
    if (!confirm("Delete this review permanently?")) return;
    deleteReview.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getAdminListReviewsQueryKey() })
    });
  };

  const handleDeleteJob = (id: number) => {
    if (!confirm("Delete this job listing permanently?")) return;
    deleteJob.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() })
    });
  };

  const filteredApps = applications?.filter(a =>
    !searchApps ||
    a.name?.toLowerCase().includes(searchApps.toLowerCase()) ||
    a.email?.toLowerCase().includes(searchApps.toLowerCase())
  ) ?? [];

  const pendingReviews = reviews?.filter(r => !r.approved).length ?? 0;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-muted/10">
      <NavBar />
      <main className="flex-1 container mx-auto px-4 py-8 max-w-7xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold font-display">Admin Dashboard</h1>
            <p className="text-muted-foreground mt-1">lavoro8.com management panel</p>
          </div>
          <Badge className="bg-green-100 text-green-800 border-green-200 text-sm px-3 py-1">
            ● Live
          </Badge>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <StatCard label="Job listings" value={jobs?.length ?? 0} icon={Briefcase} color="bg-blue-500" />
          <StatCard label="Applications" value={applications?.length ?? 0} icon={Users} color="bg-green-500" />
          <StatCard label="Reviews pending" value={pendingReviews} icon={Clock} color="bg-amber-500" />
          <StatCard label="Total applications" value={stats?.totalApplications ?? 0} icon={TrendingUp} color="bg-purple-500" />
          <StatCard label="🟢 Online ora" value={onlineData?.online ?? 0} icon={Eye} color="bg-emerald-500" />
        </div>

        <Tabs defaultValue="applications" className="w-full">
          <TabsList className="mb-6 h-11">
            <TabsTrigger value="applications" className="gap-2">
              <Users className="w-4 h-4" /> Applications ({applications?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="reviews" className="gap-2">
              <Star className="w-4 h-4" /> Reviews ({reviews?.length ?? 0})
              {pendingReviews > 0 && (
                <span className="bg-amber-500 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-bold">
                  {pendingReviews}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="jobs" className="gap-2">
              <Briefcase className="w-4 h-4" /> Listings ({jobs?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="contact" className="gap-2">
              <Mail className="w-4 h-4" /> Messages ({contactMessages?.length ?? 0})
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="applications">
            <div className="bg-background rounded-xl border shadow-sm p-6">
              <div className="flex items-center justify-between mb-4 gap-3">
                <h2 className="text-lg font-bold">Job Applications</h2>
                <Input
                  placeholder="Search by name or email..."
                  className="max-w-xs"
                  value={searchApps}
                  onChange={e => setSearchApps(e.target.value)}
                />
              </div>
              {appsLoading ? (
                <div className="space-y-2">
                  {[...Array(5)].map((_, i) => <div key={i} className="h-12 bg-muted rounded-lg animate-pulse" />)}
                </div>
              ) : filteredApps.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>No applications yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredApps.map(app => (
                    <AdminApplicationCard key={app.id} app={app} />
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="reviews">
            <div className="bg-background rounded-xl border shadow-sm p-6">
              <h2 className="text-lg font-bold mb-4">Reviews Moderation</h2>
              {reviewsLoading ? (
                <div className="space-y-2">
                  {[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-muted rounded-lg animate-pulse" />)}
                </div>
              ) : !reviews || reviews.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Star className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>No reviews yet</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Author</TableHead>
                        <TableHead>Rating</TableHead>
                        <TableHead>Review</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reviews.map(rev => (
                        <TableRow key={rev.id}>
                          <TableCell className="font-medium">{rev.name}</TableCell>
                          <TableCell>
                            <div className="flex gap-0.5">
                              {[1,2,3,4,5].map(s => (
                                <Star key={s} className={`w-3.5 h-3.5 ${s <= rev.rating ? "text-amber-400 fill-amber-400" : "text-muted-foreground"}`} />
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="max-w-[280px] truncate text-sm" title={rev.body}>{rev.body}</TableCell>
                          <TableCell>
                            <Badge className={rev.approved ? "bg-green-100 text-green-800 border-green-200" : "bg-amber-100 text-amber-800 border-amber-200"}>
                              {rev.approved ? "Approved" : "Pending"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {!rev.approved && (
                                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => handleApproveReview(rev.id)}>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-green-600" /> Approve
                                </Button>
                              )}
                              <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive hover:bg-destructive/10" onClick={() => handleDeleteReview(rev.id)}>
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="jobs">
            <div className="bg-background rounded-xl border shadow-sm p-6">
              <h2 className="text-lg font-bold mb-4">Job Listings</h2>
              {jobsLoading ? (
                <div className="space-y-2">
                  {[...Array(6)].map((_, i) => <div key={i} className="h-12 bg-muted rounded-lg animate-pulse" />)}
                </div>
              ) : !jobs || jobs.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Briefcase className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>No listings yet</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>City</TableHead>
                        <TableHead>Country</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Salary</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {jobs.map(job => (
                        <TableRow key={job.id}>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {job.createdAt ? new Date(job.createdAt).toLocaleDateString("en-GB") : "-"}
                          </TableCell>
                          <TableCell>
                            <a href={`/jobs/${job.id}`} target="_blank" rel="noopener noreferrer" className="font-medium hover:text-blue-600 transition-colors">
                              {job.title}
                            </a>
                          </TableCell>
                          <TableCell className="text-sm">{job.city}</TableCell>
                          <TableCell className="text-sm">{job.country ?? "IT"}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">{job.category}</Badge>
                          </TableCell>
                          <TableCell className="text-sm text-green-700 font-medium">
                            {job.salaryMin && job.salaryMin > 0 ? `€${job.salaryMin}–€${job.salaryMax}` : "—"}
                          </TableCell>
                          <TableCell>
                            <Button size="sm" variant="ghost" className="h-7 text-destructive hover:bg-destructive/10" onClick={() => handleDeleteJob(job.id)}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="contact">
            <div className="bg-background rounded-xl border shadow-sm p-6">
              <h2 className="text-lg font-bold mb-4">Contact Messages</h2>
              {contactLoading ? (
                <div className="space-y-2">
                  {[...Array(4)].map((_, i) => <div key={i} className="h-12 bg-muted rounded-lg animate-pulse" />)}
                </div>
              ) : !contactMessages || contactMessages.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Mail className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>No messages yet</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Message</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {contactMessages.map(msg => (
                        <TableRow key={msg.id}>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {msg.createdAt ? new Date(msg.createdAt).toLocaleDateString("en-GB") : "-"}
                          </TableCell>
                          <TableCell className="font-medium">{msg.name}</TableCell>
                          <TableCell>
                            <a href={`mailto:${msg.email}`} className="text-blue-600 hover:underline text-sm">{msg.email}</a>
                          </TableCell>
                          <TableCell className="max-w-[400px] text-sm whitespace-pre-wrap">{msg.message}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <AdminPlatformSections />
      </main>
    </div>
  );
}

function AdminPlatformSections() {
  const { getToken } = useAuth();
  const [activeTab, setActiveTab] = useState<"overview" | "moderation" | "reports" | "companies" | "users" | "audit">("overview");
  const [statusFilter, setStatusFilter] = useState<"flagged" | "all" | "active" | "paused" | "expired" | "removed">("flagged");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [analytics, setAnalytics] = useState<{
    jobsByStatus?: { status: string; count: number }[];
    usersByRole?: { role: string; count: number }[];
    companiesByStatus?: { status: string; count: number }[];
    openReports?: number;
    activeAlerts?: number;
  } | null>(null);
  const [modJobs, setModJobs] = useState<Array<{ id: number; title: string; company?: string | null; status: string; riskScore?: number | null; flagReason?: string | null }>>([]);
  const [reports, setReports] = useState<Array<{ id: number; jobId: number; reason: string; details?: string | null; status: string; createdAt?: string }>>([]);
  const [companies, setCompanies] = useState<Array<{ id: number; name: string; country?: string | null; verificationStatus: string; verificationDocKey?: string | null }>>([]);
  const [users, setUsers] = useState<Array<{ userId: string; fullName?: string | null; role: string }>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: number; actorUserId: string; action: string; entityType: string; entityId: string; createdAt?: string }>>([]);

  async function adminFetch(path: string, init?: RequestInit) {
    const token = await getToken();
    const res = await fetch(apiUrl(path), {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error((data as { error?: string } | null)?.error || `HTTP ${res.status}`);
    }
    return data;
  }

  async function loadTab(tab = activeTab, jobStatus = statusFilter) {
    setError(null);
    setLoading(true);
    try {
      if (tab === "overview") {
        setAnalytics(await adminFetch("/api/admin/analytics"));
      } else if (tab === "moderation") {
        const data = await adminFetch(`/api/admin/jobs?status=${encodeURIComponent(jobStatus)}&limit=50`);
        setModJobs(Array.isArray(data?.items) ? data.items : []);
      } else if (tab === "reports") {
        const data = await adminFetch("/api/admin/reports");
        setReports(Array.isArray(data) ? data : []);
      } else if (tab === "companies") {
        const data = await adminFetch("/api/admin/companies");
        setCompanies(Array.isArray(data) ? data : []);
      } else if (tab === "users") {
        const data = await adminFetch("/api/admin/users");
        setUsers(Array.isArray(data) ? data : []);
      } else if (tab === "audit") {
        const data = await adminFetch("/api/admin/audit-logs?limit=50");
        setAuditLogs(Array.isArray(data?.items) ? data.items : []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Backend API unreachable");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    void loadTab(activeTab, statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, statusFilter]);

  return (
    <div className="mt-10 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold font-display">Platform Administration</h2>
        <Button size="sm" variant="outline" onClick={() => void loadTab(activeTab, statusFilter)}>
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {([
          ["overview", "Overview"],
          ["moderation", "Jobs & Moderation"],
          ["reports", "Reports"],
          ["companies", "Employers & Verification"],
          ["users", "Users"],
          ["audit", "Audit Logs"],
        ] as const).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={activeTab === key ? "default" : "outline"}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          API unavailable or unauthorized: {error}
        </div>
      )}

      <div className="bg-background rounded-xl border shadow-sm p-5">
        {loading ? (
          <div className="py-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : activeTab === "overview" ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div className="rounded-lg border p-3"><p className="text-muted-foreground text-xs">Open Reports</p><p className="text-xl font-bold">{analytics?.openReports ?? 0}</p></div>
            <div className="rounded-lg border p-3"><p className="text-muted-foreground text-xs">Active Alerts</p><p className="text-xl font-bold">{analytics?.activeAlerts ?? 0}</p></div>
            <div className="rounded-lg border p-3"><p className="text-muted-foreground text-xs">Job Statuses</p><p className="text-xs mt-1">{analytics?.jobsByStatus?.map((x) => `${x.status}: ${x.count}`).join(", ") || "No data"}</p></div>
            <div className="rounded-lg border p-3"><p className="text-muted-foreground text-xs">Users by Role</p><p className="text-xs mt-1">{analytics?.usersByRole?.map((x) => `${x.role}: ${x.count}`).join(", ") || "No data"}</p></div>
          </div>
        ) : activeTab === "moderation" ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(["flagged", "all", "active", "paused", "expired", "removed"] as const).map((s) => (
                <Button key={s} size="sm" variant={statusFilter === s ? "default" : "outline"} onClick={() => setStatusFilter(s)}>
                  {s}
                </Button>
              ))}
            </div>
            {modJobs.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">No jobs for status "{statusFilter}".</p>
            ) : (
              <div className="space-y-2">
                {modJobs.map((j) => (
                  <div key={j.id} className="rounded-lg border p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="font-semibold">{j.title} <Badge variant="outline" className="ml-1">{j.status}</Badge></p>
                      {j.flagReason && <p className="text-xs text-amber-700 mt-0.5">Risk {j.riskScore ?? 0}: {j.flagReason}</p>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(["active", "paused", "expired", "removed"] as const).map((next) => (
                        <Button
                          key={next}
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await adminFetch(`/api/admin/jobs/${j.id}`, {
                                method: "PATCH",
                                body: JSON.stringify({ status: next }),
                              });
                              void loadTab("moderation", statusFilter);
                            } catch (e) {
                              setError(e instanceof Error ? e.message : "Update failed");
                            }
                          }}
                        >
                          {next === "active" ? "approve" : next}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeTab === "reports" ? (
          reports.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No job reports.</p>
          ) : (
            <div className="space-y-2">
              {reports.map((r) => (
                <div key={r.id} className="rounded-lg border p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold">Job #{r.jobId} — {r.reason} <Badge variant="outline" className="ml-1">{r.status}</Badge></p>
                    {r.details && <p className="text-xs text-muted-foreground mt-0.5">{r.details}</p>}
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={async () => {
                      await adminFetch(`/api/admin/reports/${r.id}`, { method: "PATCH", body: JSON.stringify({ status: "dismissed" }) });
                      void loadTab("reports");
                    }}>Dismiss</Button>
                    <Button size="sm" variant="outline" onClick={async () => {
                      await adminFetch(`/api/admin/reports/${r.id}`, { method: "PATCH", body: JSON.stringify({ status: "reviewed" }) });
                      void loadTab("reports");
                    }}>Reviewed</Button>
                    <Button size="sm" variant="destructive" onClick={async () => {
                      await adminFetch(`/api/admin/reports/${r.id}`, { method: "PATCH", body: JSON.stringify({ status: "removed", removeJob: true }) });
                      void loadTab("reports");
                    }}>Remove Job</Button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeTab === "companies" ? (
          companies.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No companies registered yet.</p>
          ) : (
            <div className="space-y-2">
              {companies.map((c) => (
                <div key={c.id} className="rounded-lg border p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold">{c.name} <Badge variant="outline" className="ml-1">{c.verificationStatus}</Badge></p>
                    <p className="text-xs text-muted-foreground">{c.country || "—"}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.verificationDocKey && (
                      <Button size="sm" variant="outline" onClick={async () => {
                        try {
                          const data = await adminFetch(`/api/admin/companies/${c.id}/verification-doc-url`);
                          if (data?.url) window.open(data.url, "_blank", "noopener,noreferrer");
                        } catch (e) {
                          setError(e instanceof Error ? e.message : "Could not load doc URL");
                        }
                      }}>View Doc</Button>
                    )}
                    <Button size="sm" variant="outline" onClick={async () => {
                      await adminFetch(`/api/admin/companies/${c.id}/verification`, { method: "PATCH", body: JSON.stringify({ status: "verified" }) });
                      void loadTab("companies");
                    }}>Approve</Button>
                    <Button size="sm" variant="destructive" onClick={async () => {
                      const note = window.prompt("Rejection note (optional):") ?? "";
                      await adminFetch(`/api/admin/companies/${c.id}/verification`, { method: "PATCH", body: JSON.stringify({ status: "rejected", rejection_note: note }) });
                      void loadTab("companies");
                    }}>Reject</Button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeTab === "users" ? (
          users.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No user profiles yet.</p>
          ) : (
            <div className="space-y-2">
              {users.map((u) => (
                <div key={u.userId} className="rounded-lg border p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold">{u.fullName || u.userId}</p>
                    <p className="text-xs text-muted-foreground font-mono">{u.userId}</p>
                  </div>
                  <select
                    value={u.role}
                    onChange={async (e) => {
                      try {
                        await adminFetch(`/api/admin/users/${encodeURIComponent(u.userId)}/role`, {
                          method: "PATCH",
                          body: JSON.stringify({ role: e.target.value }),
                        });
                        void loadTab("users");
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Role update failed");
                      }
                    }}
                    className="h-9 rounded-lg border bg-background px-2 text-xs"
                  >
                    <option value="candidate">candidate</option>
                    <option value="employer">employer</option>
                    <option value="admin">admin</option>
                  </select>
                </div>
              ))}
            </div>
          )
        ) : auditLogs.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">No audit logs recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {auditLogs.map((log) => (
              <div key={log.id} className="rounded-lg border p-2.5 text-xs flex flex-wrap justify-between gap-2">
                <span><strong>{log.action}</strong> — {log.entityType} #{log.entityId} ({log.actorUserId})</span>
                <span className="text-muted-foreground">{log.createdAt ? new Date(log.createdAt).toLocaleString() : ""}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
