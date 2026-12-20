import { useState, useRef, useEffect, useCallback } from "react";
import { useRoute, useLocation, Link } from "wouter";
import { NavBar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useSeo } from "@/lib/use-seo";
import { useAuth } from "@clerk/react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
  ArrowLeft,
  Send,
  Clock,
  Eye,
  MessageCircle,
  CheckCircle2,
  XCircle,
  Loader2,
  Building2,
  User,
  AlertCircle,
  RefreshCw,
  LogIn,
} from "lucide-react";
import { format } from "date-fns";

const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

type AppStatus = "sent" | "pending" | "viewed" | "interview" | "replied" | "accepted" | "rejected";

interface ChatMessage {
  id: number | string;
  senderType: "applicant" | "admin" | "company";
  text: string;
  createdAt: string;
}

const STATUS_CONFIG: Record<AppStatus, { label: string; icon: typeof Clock; color: string }> = {
  sent:      { label: "Sent",              icon: Clock,         color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  pending:   { label: "Pending",           icon: Clock,         color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  viewed:    { label: "Viewed by employer", icon: Eye,          color: "bg-blue-100 text-blue-800 border-blue-200" },
  interview: { label: "Interview",         icon: MessageCircle, color: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  replied:   { label: "Employer replied",  icon: MessageCircle, color: "bg-purple-100 text-purple-800 border-purple-200" },
  accepted:  { label: "Accepted",          icon: CheckCircle2,  color: "bg-green-100 text-green-800 border-green-200" },
  rejected:  { label: "Not selected",      icon: XCircle,       color: "bg-red-100 text-red-700 border-red-200" },
};

export default function ApplicationChatPage() {
  const [, params] = useRoute("/my-applications/:id");
  const [, navigate] = useLocation();
  const appId = params?.id ?? "";
  const { isLoaded, isSignedIn, getToken } = useAuth();

  useSeo({ title: "Application Chat — lavoro8.com", description: "Direct messages with the employer", noindex: true });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<AppStatus>("pending");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadThread = useCallback(async () => {
    if (!appId || !isSignedIn) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE}/api/applications/${encodeURIComponent(appId)}/messages`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const ct = res.headers.get("content-type") ?? "";
      const data = ct.includes("application/json") ? await res.json() : null;
      if (!res.ok) {
        throw new Error(data?.error || `Could not load messages (${res.status})`);
      }
      setMessages(Array.isArray(data?.messages) ? data.messages : []);
      if (data?.application?.status) {
        setStatus(data.application.status as AppStatus);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Messages service is currently unavailable.");
    } finally {
      setLoading(false);
    }
  }, [appId, isSignedIn, getToken]);

  useEffect(() => {
    if (isLoaded) void loadThread();
  }, [isLoaded, loadThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function sendMessage() {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError(null);
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE}/api/applications/${encodeURIComponent(appId)}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ text: trimmed }),
      });
      const ct = res.headers.get("content-type") ?? "";
      const data = ct.includes("application/json") ? await res.json() : null;
      if (!res.ok) {
        throw new Error(data?.error || `Failed to send message (${res.status})`);
      }
      if (data) setMessages((prev) => [...prev, data]);
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  }

  if (!isLoaded || loading) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-background">
        <NavBar />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
        <Footer />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-background">
        <NavBar />
        <main className="flex-1 flex items-center justify-center px-4">
          <Card className="p-8 max-w-sm w-full text-center space-y-4">
            <h1 className="text-xl font-bold font-display">Sign in required</h1>
            <p className="text-sm text-muted-foreground">Please sign in to view your application messages.</p>
            <Button asChild className="w-full gap-2">
              <Link href="/sign-in"><LogIn className="w-4 h-4" /> Sign In</Link>
            </Button>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  const StatusIcon = cfg.icon;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      <NavBar />
      <main className="flex-1 max-w-2xl mx-auto w-full flex flex-col px-4 py-6 gap-4">
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate("/my-applications")} className="gap-1 -ml-1">
            <ArrowLeft className="w-4 h-4" /> My Applications
          </Button>
          <Button variant="outline" size="sm" onClick={() => void loadThread()} className="gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
        </div>

        <Card className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-semibold">Application #{appId}</p>
              <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border mt-1 ${cfg.color}`}>
                <StatusIcon className="w-3.5 h-3.5" /> {cfg.label}
              </span>
            </div>
          </div>
        </Card>

        {error && (
          <div className="flex items-start gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex-1 flex flex-col gap-2 min-h-[260px] max-h-[440px] overflow-y-auto rounded-xl border bg-muted/30 p-3">
          {messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 gap-2">
              <MessageCircle className="w-10 h-10 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground font-medium">No messages yet.</p>
              <p className="text-xs text-muted-foreground">Write a message to the employer below.</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isApplicant = msg.senderType === "applicant";
              const d = new Date(msg.createdAt);
              return (
                <div key={msg.id} className={`flex ${isApplicant ? "justify-end" : "justify-start"}`}>
                  <div className={`flex items-end gap-1.5 max-w-[80%] ${isApplicant ? "flex-row-reverse" : ""}`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${isApplicant ? "bg-primary" : "bg-muted-foreground/20"}`}>
                      {isApplicant ? <User className="w-3.5 h-3.5 text-primary-foreground" /> : <Building2 className="w-3.5 h-3.5 text-foreground/60" />}
                    </div>
                    <div className={`rounded-2xl px-4 py-2.5 text-sm shadow-sm ${isApplicant ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-white border text-foreground rounded-bl-sm"}`}>
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                      <p className={`text-[10px] mt-1 ${isApplicant ? "text-primary-foreground/60 text-right" : "text-muted-foreground"}`}>
                        {isNaN(d.getTime()) ? "" : format(d, "HH:mm")}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <Card className="p-3 space-y-2">
          <Textarea
            placeholder="Write a message to the employer..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="resize-none min-h-[80px] text-sm border-0 bg-muted/50 focus-visible:ring-0"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void sendMessage();
            }}
          />
          <div className="flex items-center justify-between">
            <p className="text-[10px] text-muted-foreground">Ctrl+Enter to send</p>
            <Button onClick={() => void sendMessage()} disabled={!text.trim() || sending} className="gap-1.5" size="sm">
              {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />} Send
            </Button>
          </div>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
