import { useRef, useState } from "react";
import { useAuth } from "@clerk/react";
import { Upload, FileText, X, AlertCircle } from "lucide-react";
import { useLang } from "@/lib/lang-context";
import { apiUrl } from "@/lib/native";

const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

type CvUploadProps = {
  onUploaded: (cvKey: string) => void;
  onClear: () => void;
};

/**
 * Private PDF CV uploader matching POST /api/cv/upload:
 * - Raw binary body with Content-Type: application/pdf (max 5 MB)
 * - Requires Clerk Bearer auth (Authorization: Bearer <token>)
 * - Emits real stored `cvKey` ("cvs/<userId>/<uuid>.pdf") on HTTP 201
 */
export function CvUpload({ onUploaded, onClear }: CvUploadProps) {
  const { tr } = useLang();
  const { isSignedIn, getToken } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "done" | "error">("idle");
  const [fileName, setFileName] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleFile(file: File) {
    if (!file) return;
    setErrorMsg(null);
    setFileName(file.name);

    if (!isSignedIn) {
      setStatus("error");
      setErrorMsg("Please sign in to upload a private PDF CV.");
      return;
    }

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setStatus("error");
      setErrorMsg("Only PDF files (.pdf) are accepted.");
      return;
    }

    if (file.size === 0 || file.size > MAX_PDF_BYTES) {
      setStatus("error");
      setErrorMsg("PDF file must be between 1 byte and 5 MB.");
      return;
    }

    setStatus("uploading");
    try {
      const token = await getToken();
      if (!token) {
        setStatus("error");
        setErrorMsg("Authentication token unavailable. Please sign in again.");
        return;
      }

      const res = await fetch(apiUrl("/api/cv/upload"), {
        method: "POST",
        headers: {
          "Content-Type": "application/pdf",
          Authorization: `Bearer ${token}`,
        },
        body: file,
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setStatus("error");
        setErrorMsg("Sign in required (HTTP 401) to upload your CV.");
        return;
      }
      if (res.status === 413) {
        setStatus("error");
        setErrorMsg("File exceeds the 5 MB upload limit (HTTP 413).");
        return;
      }
      if (res.status === 503) {
        setStatus("error");
        setErrorMsg(data?.error || "Private CV storage is not configured on this server yet (HTTP 503).");
        return;
      }
      if (!res.ok || typeof data?.cvKey !== "string") {
        setStatus("error");
        setErrorMsg(data?.error || `CV upload failed (HTTP ${res.status}).`);
        return;
      }

      setStatus("done");
      onUploaded(data.cvKey);
    } catch {
      setStatus("error");
      setErrorMsg("Network error while uploading CV. Please try again.");
    }
  }

  function handleClear() {
    setStatus("idle");
    setFileName("");
    setErrorMsg(null);
    if (inputRef.current) inputRef.current.value = "";
    onClear();
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />

      {status === "idle" && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full border-2 border-dashed border-border rounded-xl p-5 flex flex-col items-center gap-2 hover:border-primary hover:bg-primary/5 transition-all cursor-pointer bg-background"
        >
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <Upload className="w-5 h-5" />
          </div>
          <span className="text-sm font-semibold text-foreground text-center">
            {tr("cvLabel") || "Upload PDF CV (max 5 MB)"}
          </span>
          <span className="text-xs text-muted-foreground text-center">
            PDF only · Stored privately · Max 5 MB
          </span>
        </button>
      )}

      {status === "uploading" && (
        <div className="w-full border rounded-xl p-4 flex items-center gap-3 bg-muted/30">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin shrink-0" />
          <span className="text-sm text-muted-foreground">
            {tr("cvUploading") || "Uploading PDF CV securely..."}
          </span>
        </div>
      )}

      {status === "done" && (
        <div className="w-full border border-green-300 rounded-xl p-3.5 flex items-center justify-between gap-3 bg-green-50/80">
          <div className="flex items-center gap-3 overflow-hidden">
            <FileText className="w-5 h-5 text-green-600 shrink-0" />
            <div className="truncate">
              <p className="text-xs font-bold text-green-800">
                {tr("cvUploaded") || "PDF CV uploaded securely"}
              </p>
              <p className="text-xs text-green-700 truncate font-mono mt-0.5">{fileName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="text-muted-foreground hover:text-foreground p-1 shrink-0 rounded-md hover:bg-green-100"
            aria-label="Remove uploaded CV"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {status === "error" && (
        <div className="w-full border border-red-200 rounded-xl p-3.5 flex items-start justify-between gap-3 bg-red-50">
          <div className="flex items-start gap-2 text-xs text-red-700 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg || "Upload failed. Please try again with a valid PDF."}</span>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="text-xs font-semibold text-red-700 hover:underline shrink-0"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
